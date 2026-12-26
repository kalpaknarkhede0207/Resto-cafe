import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";
import { restoreStockForOrder } from "@/lib/inventory";

const patchOrderSchema = z.object({
  status: z
    .enum([
      "AWAITING_PAYMENT",
      "QUEUED",
      "IN_PROCESS",
      "DELIVERED",
      "NEW",
      "PREPARING",
      "READY",
      "COMPLETED",
      "CANCELLED",
    ])
    .optional(),
  notes: z.string().max(300).optional(),
  customerId: z.string().nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update" }, { status: 400 });
    }

    const nextStatus = parsed.data.status;
    const updated = await prisma.order.update({
      where: { id },
      data: {
        ...(nextStatus ? { status: nextStatus } : {}),
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
        ...(parsed.data.customerId !== undefined ? { customerId: parsed.data.customerId } : {}),
        ...(nextStatus === "IN_PROCESS" || nextStatus === "PREPARING" ? { startedAt: new Date() } : {}),
        ...(nextStatus === "DELIVERED" || nextStatus === "COMPLETED"
          ? { completedAt: new Date(), deliveredAt: new Date() }
          : {}),
      },
      include: {
        items: true,
        table: { select: { id: true, code: true, label: true } },
        customer: { select: { id: true, name: true, phone: true, stamps: true, udhaarDue: true } },
      },
    });

    liveBus.emit("order:updated", { id: updated.id, status: updated.status });
    liveBus.emit("queue:updated", { id: updated.id, status: updated.status });
    return NextResponse.json({ order: updated });
  } catch (err) {
    console.error("Patch order error:", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const restoredIds = await prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id, status: { not: "CANCELLED" } },
      data: { status: "CANCELLED" },
    });
    if (claimed.count === 0) return [];
    return restoreStockForOrder(tx, id);
  });

  if (restoredIds.length > 0) {
    liveBus.emit("menu:updated", { ids: restoredIds });
  }
  liveBus.emit("order:updated", { id, status: "CANCELLED" });
  return NextResponse.json({ ok: true });
}
