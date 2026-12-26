import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

const transferSchema = z.object({
  targetTableId: z.string().min(1),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = transferSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Select a destination table" }, { status: 400 });
  }

  const [order, targetTable] = await Promise.all([
    prisma.order.findUnique({ where: { id } }),
    prisma.floorTable.findUnique({ where: { id: parsed.data.targetTableId } }),
  ]);

  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (!targetTable) return NextResponse.json({ error: "Destination table not found" }, { status: 404 });
  if (order.tableId === targetTable.id) {
    return NextResponse.json({ order, unchanged: true });
  }

  const sourceTableId = order.tableId;
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.order.update({
      where: { id },
      data: { tableId: targetTable.id },
      include: {
        items: true,
        table: { select: { id: true, code: true, label: true } },
      },
    });

    await tx.floorTable.update({
      where: { id: targetTable.id },
      data: { status: "ORDERING" },
    });

    if (sourceTableId) {
      const remaining = await tx.order.count({
        where: {
          tableId: sourceTableId,
          id: { not: id },
          status: { in: ["QUEUED", "IN_PROCESS", "NEW", "PREPARING", "READY"] },
        },
      });
      if (remaining === 0) {
        await tx.floorTable.update({
          where: { id: sourceTableId },
          data: { status: "EMPTY" },
        });
      }
    }

    return saved;
  });

  liveBus.emit("order:updated", { id: updated.id, tableId: targetTable.id });
  liveBus.emit("table:updated", { id: targetTable.id });
  if (sourceTableId) liveBus.emit("table:updated", { id: sourceTableId });

  return NextResponse.json({ order: updated });
}
