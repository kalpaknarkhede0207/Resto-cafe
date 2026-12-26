import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";
import { nextCounterValue } from "@/lib/counters";
import { getTodayKey } from "@/lib/queue";
import { computeItemSplitTotals } from "@/lib/split-bill";
import { toNum } from "@/lib/money";

const splitSchema = z.object({
  mode: z.literal("ITEMS"),
  items: z
    .array(
      z.object({
        orderItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = splitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Select items to split" }, { status: 400 });
  }

  const [order, settings] = await Promise.all([
    prisma.order.findUnique({
      where: { id },
      include: { items: true, table: { select: { id: true, code: true, label: true } } },
    }),
    prisma.restaurantSettings.findUnique({ where: { id: "default" } }),
  ]);

  if (!order || !settings) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  if (order.paymentStatus === "PAID") {
    return NextResponse.json({ error: "Cannot split an already paid bill." }, { status: 400 });
  }

  const itemMap = new Map(order.items.map((i) => [i.id, i]));
  const totalOriginalQty = order.items.reduce((s, i) => s + i.quantity, 0);
  let totalSplitQty = 0;

  const requestedById = new Map<string, number>();
  for (const req of parsed.data.items) {
    const src = itemMap.get(req.orderItemId);
    if (!src) {
      return NextResponse.json({ error: "Invalid order item in split." }, { status: 400 });
    }
    const nextQty = (requestedById.get(req.orderItemId) ?? 0) + req.quantity;
    if (nextQty > src.quantity) {
      return NextResponse.json(
        { error: `Split quantity exceeds ordered quantity for ${src.name}.` },
        { status: 400 }
      );
    }
    requestedById.set(req.orderItemId, nextQty);
  }

  for (const q of requestedById.values()) totalSplitQty += q;
  if (totalSplitQty === 0 || totalSplitQty >= totalOriginalQty) {
    return NextResponse.json(
      { error: "Select at least 1 item and leave at least 1 item on the original bill." },
      { status: 400 }
    );
  }

  const childItemsData = Array.from(requestedById.entries()).map(([orderItemId, qty]) => {
    const src = itemMap.get(orderItemId)!;
    const unitPrice = toNum(src.unitPrice);
    return {
      menuItemId: src.menuItemId,
      name: src.name,
      unitPrice,
      quantity: qty,
      modifiersJson: src.modifiersJson,
      note: src.note,
      lineTotal: Math.round(unitPrice * qty * 100) / 100,
    };
  });

  const childSubtotal = childItemsData.reduce((s, i) => s + i.lineTotal, 0);
  const { parentTotals, childTotals } = computeItemSplitTotals({
    parentOriginalSubtotal: toNum(order.subtotal),
    parentOriginalDiscount: toNum(order.discountAmt),
    childSubtotal,
    gstEnabled: settings.gstEnabled,
    gstPercent: settings.gstPercent,
  });

  const todayKey = getTodayKey();
  const result = await prisma.$transaction(async (tx) => {
    const [nextOrderNumber, nextKotNumber, nextToken] = await Promise.all([
      nextCounterValue(tx, { scope: "ORDER_NUMBER", dateKey: "GLOBAL", seedFloor: 1000 }),
      nextCounterValue(tx, { scope: "KOT_NUMBER", dateKey: "GLOBAL", seedFloor: 0 }),
      nextCounterValue(tx, { scope: "QUEUE_TOKEN", dateKey: todayKey, seedFloor: 0 }),
    ]);

    for (const [orderItemId, qty] of requestedById.entries()) {
      const src = itemMap.get(orderItemId)!;
      if (qty === src.quantity) {
        await tx.orderItem.delete({ where: { id: orderItemId } });
      } else {
        const remain = src.quantity - qty;
        await tx.orderItem.update({
          where: { id: orderItemId },
          data: {
            quantity: remain,
            lineTotal: Math.round(toNum(src.unitPrice) * remain * 100) / 100,
          },
        });
      }
    }

    const parent = await tx.order.update({
      where: { id: order.id },
      data: {
        subtotal: parentTotals.subtotal,
        discountAmt: parentTotals.discountAmt,
        taxAmt: parentTotals.taxAmt,
        total: parentTotals.total,
      },
      include: {
        items: true,
        table: { select: { id: true, code: true, label: true } },
      },
    });

    const child = await tx.order.create({
      data: {
        orderNumber: nextOrderNumber,
        kotNumber: nextKotNumber,
        queueToken: nextToken,
        queueDate: todayKey,
        source: order.source,
        status: order.status,
        tableId: order.tableId,
        guestName: order.guestName ? `${order.guestName} (Split)` : "Split Bill",
        notes: `Split from Bill #${order.orderNumber}`,
        subtotal: childTotals.subtotal,
        discountAmt: childTotals.discountAmt,
        taxAmt: childTotals.taxAmt,
        total: childTotals.total,
        paymentStatus: "UNPAID",
        queuedAt: order.queuedAt ?? new Date(),
        startedAt: order.startedAt,
        deliveredAt: order.deliveredAt,
        items: { create: childItemsData },
      },
      include: {
        items: true,
        table: { select: { id: true, code: true, label: true } },
      },
    });

    return { parent, child };
  });

  liveBus.emit("order:created", { id: result.child.id, splitFrom: order.id });
  liveBus.emit("order:updated", { id: result.parent.id });
  if (order.tableId) liveBus.emit("table:updated", { id: order.tableId });

  return NextResponse.json(result, { status: 201 });
}
