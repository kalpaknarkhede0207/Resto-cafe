import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { liveBus } from "@/lib/events";
import { formatQueueToken, getTodayKey } from "@/lib/queue";

const confirmSchema = z.object({
  method: z.enum(["UPI", "CASH"]),
  utrRef: z.string().max(24).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = confirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payment confirmation" }, { status: 400 });
    }

    const existing = await prisma.order.findUnique({
      where: { id },
      include: { table: { select: { id: true, code: true, label: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Idempotent if already queued/processing/delivered
    if (existing.status !== "AWAITING_PAYMENT") {
      return NextResponse.json({ order: existing, alreadyConfirmed: true });
    }

    const todayKey = getTodayKey();
    const cleanUtr = parsed.data.utrRef?.replace(/[^a-zA-Z0-9]/g, "").slice(-12) || null;

    const updated = await prisma.$transaction(async (tx) => {
      const [settings, maxTokenRow, inProcessCount] = await Promise.all([
        tx.restaurantSettings.findUnique({ where: { id: "default" } }),
        tx.order.findFirst({
          where: { queueDate: todayKey, queueToken: { not: null } },
          orderBy: { queueToken: "desc" },
          select: { queueToken: true },
        }),
        tx.order.count({
          where: { status: { in: ["IN_PROCESS", "PREPARING"] } },
        }),
      ]);

      const nextToken = (maxTokenRow?.queueToken ?? 0) + 1;
      const shouldStartNow = inProcessCount === 0 && (settings?.autoPromoteQueue ?? true);
      const now = new Date();

      const saved = await tx.order.update({
        where: { id },
        data: {
          queueToken: nextToken,
          queueDate: todayKey,
          status: shouldStartNow ? "IN_PROCESS" : "QUEUED",
          paymentMode: parsed.data.method,
          paymentStatus: parsed.data.method === "UPI" ? "PENDING_VERIFY" : "CASH_PENDING",
          utrRef: cleanUtr,
          queuedAt: now,
          startedAt: shouldStartNow ? now : null,
        },
        include: {
          items: true,
          table: { select: { id: true, code: true, label: true } },
        },
      });

      if (existing.tableId) {
        await tx.floorTable.update({
          where: { id: existing.tableId },
          data: { status: "ORDERING" },
        });
      }

      return saved;
    });

    const tokenLabel = formatQueueToken(updated.queueToken);
    liveBus.emit("order:created", {
      id: updated.id,
      tableCode: updated.table?.code ?? "Counter",
      orderNumber: updated.orderNumber,
      queueToken: updated.queueToken,
      tokenLabel,
      paymentMode: parsed.data.method,
    });
    liveBus.emit("queue:updated", { id: updated.id, status: updated.status });
    if (updated.tableId) {
      liveBus.emit("table:updated", { id: updated.tableId, status: "ORDERING" });
    }

    return NextResponse.json({ order: updated, tokenLabel });
  } catch (err) {
    console.error("Confirm payment error:", err);
    return NextResponse.json({ error: "Could not join queue" }, { status: 500 });
  }
}
