import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";
import { calculateBillTotals } from "@/lib/format";
import { nextCounterValue } from "@/lib/counters";
import { decrementStockForItems, InventoryError } from "@/lib/inventory";
import { PricingError, resolveOrderItems } from "@/lib/order-pricing";
import { getTodayKey } from "@/lib/queue";
import { toNum } from "@/lib/money";

const createOrderSchema = z.object({
  source: z.enum(["QR", "WALK_IN", "TAKEAWAY", "ONLINE"]).default("WALK_IN"),
  tableId: z.string().nullable().optional(),
  customerId: z.string().nullable().optional(),
  guestName: z.string().max(80).optional(),
  notes: z.string().max(300).optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.string(),
        quantity: z.number().int().min(1).max(50),
        modifiers: z
          .array(z.object({ label: z.string().max(80), priceDelta: z.number().optional() }))
          .optional()
          .default([]),
        note: z.string().max(160).optional(),
      })
    )
    .min(1),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const orders = await prisma.order.findMany({
    where: { status: { not: "CANCELLED" } },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      items: true,
      table: { select: { id: true, code: true, label: true } },
      customer: { select: { id: true, name: true, phone: true, stamps: true, udhaarDue: true } },
    },
  });
  return NextResponse.json({ orders });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid order data" }, { status: 400 });
    }

    const [settings, offer, menuRows] = await Promise.all([
      prisma.restaurantSettings.findUnique({ where: { id: "default" } }),
      prisma.offerConfig.findUnique({ where: { id: "default" } }),
      prisma.menuItem.findMany({
        where: { id: { in: parsed.data.items.map((i) => i.menuItemId) } },
      }),
    ]);

    if (!settings) {
      return NextResponse.json({ error: "Settings missing" }, { status: 500 });
    }

    let orderItemsData;
    try {
      orderItemsData = resolveOrderItems(menuRows, parsed.data.items, {
        enforceAvailability: false,
      });
    } catch (e) {
      if (e instanceof PricingError) {
        return NextResponse.json({ error: e.message }, { status: 400 });
      }
      throw e;
    }

    const subtotal = orderItemsData.reduce((s, i) => s + i.lineTotal, 0);
    let discountAmt = 0;
    if (offer && offer.isActive && subtotal >= toNum(offer.minOrderAmount)) {
      const discVal = toNum(offer.discountValue);
      discountAmt =
        offer.discountType === "PERCENT"
          ? Number(((subtotal * discVal) / 100).toFixed(2))
          : Math.min(subtotal, discVal);
    }

    const totals = calculateBillTotals({
      subtotal,
      discountAmt,
      gstEnabled: settings.gstEnabled,
      gstPercent: settings.gstPercent,
    });

    const todayKey = getTodayKey();
    const now = new Date();

    let stockChangedIds: string[] = [];
    const order = await prisma.$transaction(async (tx) => {
      stockChangedIds = await decrementStockForItems(
        tx,
        orderItemsData.map((i) => ({
          menuItemId: i.menuItemId,
          name: i.name,
          quantity: i.quantity,
        })),
        `POS ${parsed.data.source}`
      );

      const [inProcessCount, nextOrderNumber, nextKotNumber, nextToken] = await Promise.all([
        tx.order.count({
          where: { status: { in: ["IN_PROCESS", "PREPARING"] } },
        }),
        nextCounterValue(tx, { scope: "ORDER_NUMBER", dateKey: "GLOBAL", seedFloor: 1000 }),
        nextCounterValue(tx, { scope: "KOT_NUMBER", dateKey: "GLOBAL", seedFloor: 0 }),
        nextCounterValue(tx, { scope: "QUEUE_TOKEN", dateKey: todayKey, seedFloor: 0 }),
      ]);
      const startNow = inProcessCount === 0 && settings.autoPromoteQueue;

      const created = await tx.order.create({
        data: {
          orderNumber: nextOrderNumber,
          kotNumber: nextKotNumber,
          queueToken: nextToken,
          queueDate: todayKey,
          source: parsed.data.source,
          status: startNow ? "IN_PROCESS" : "QUEUED",
          tableId: parsed.data.tableId || null,
          customerId: parsed.data.customerId || null,
          guestName: parsed.data.guestName || null,
          notes: parsed.data.notes || null,
          subtotal: totals.subtotal,
          discountAmt: totals.discountAmt,
          taxAmt: totals.taxAmt,
          total: totals.total,
          paymentStatus: "UNPAID",
          queuedAt: now,
          startedAt: startNow ? now : null,
          items: { create: orderItemsData },
        },
        include: {
          items: true,
          table: { select: { id: true, code: true, label: true } },
          customer: { select: { id: true, name: true, phone: true, stamps: true, udhaarDue: true } },
        },
      });

      if (parsed.data.tableId) {
        await tx.floorTable.update({
          where: { id: parsed.data.tableId },
          data: { status: "ORDERING" },
        });
      }

      return created;
    });

    if (parsed.data.tableId) {
      liveBus.emit("table:updated", { id: parsed.data.tableId, status: "ORDERING" });
    }

    if (stockChangedIds.length > 0) {
      liveBus.emit("menu:updated", { ids: stockChangedIds });
    }

    liveBus.emit("order:created", {
      id: order.id,
      orderNumber: order.orderNumber,
      queueToken: order.queueToken,
    });
    liveBus.emit("queue:updated", { id: order.id, status: order.status });
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    if (err instanceof InventoryError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("Create order error:", err);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}
