import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { liveBus } from "@/lib/events";
import { nextCounterValue } from "@/lib/counters";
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

    // Fast-path idempotency if already queued/processing/delivered
    if (existing.status !== "AWAITING_PAYMENT") {
      return NextResponse.json({ order: existing, alreadyConfirmed: true });
    }

    const todayKey = getTodayKey();
    const cleanUtr = parsed.data.utrRef?.replace(/[^a-zA-Z0-9]/g, "").slice(-12) || null;

    const txResult = await prisma.$transaction(async (tx) => {
      // Atomic claim prevents concurrent taps from allocating two tokens for the same order.
      const claimed = await tx.order.updateMany({
        where: { id, status: "AWAITING_PAYMENT" },
        data: {
          paymentMode: parsed.data.method,
          paymentStatus: parsed.data.method === "UPI" ? "PENDING_VERIFY" : "CASH_PENDING",
          utrRef: cleanUtr,
        },
      });

      if (claimed.count === 0) {
        const current = await tx.order.findUnique({
          where: { id },
          include: {
            items: true,
            table: { select: { id: true, code: true, label: true } },
          },
        });
        return { order: current, alreadyConfirmed: true };
      }

      const [settings, inProcessCount, nextToken] = await Promise.all([
        tx.restaurantSettings.findUnique({ where: { id: "default" } }),
        tx.order.count({
          where: { status: { in: ["IN_PROCESS", "PREPARING"] } },
        }),
        nextCounterValue(tx, { scope: "QUEUE_TOKEN", dateKey: todayKey, seedFloor: 0 }),
      ]);

      const shouldStartNow = inProcessCount === 0 && (settings?.autoPromoteQueue ?? true);
      const now = new Date();

      const saved = await tx.order.update({
        where: { id },
        data: {
          queueToken: nextToken,
          queueDate: todayKey,
          status: shouldStartNow ? "IN_PROCESS" : "QUEUED",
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

      return { order: saved, alreadyConfirmed: false };
    });

    if (!txResult.order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (txResult.alreadyConfirmed) {
      return NextResponse.json({ order: txResult.order, alreadyConfirmed: true });
    }

    const updated = txResult.order;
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
