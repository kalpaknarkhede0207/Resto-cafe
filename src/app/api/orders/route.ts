import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";
import { calculateBillTotals } from "@/lib/format";
import { getTodayKey } from "@/lib/queue";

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
          .array(z.object({ label: z.string(), priceDelta: z.number() }))
          .optional()
          .default([]),
        note: z.string().optional(),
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
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid order data" }, { status: 400 });
    }

    const [settings, offer, menuRows, lastOrder] = await Promise.all([
      prisma.restaurantSettings.findUnique({ where: { id: "default" } }),
      prisma.offerConfig.findUnique({ where: { id: "default" } }),
      prisma.menuItem.findMany({
        where: { id: { in: parsed.data.items.map((i) => i.menuItemId) } },
      }),
      prisma.order.findFirst({ orderBy: { orderNumber: "desc" } }),
    ]);

    if (!settings) {
      return NextResponse.json({ error: "Settings missing" }, { status: 500 });
    }

    const menuMap = new Map(menuRows.map((m) => [m.id, m]));
    const orderItemsData = parsed.data.items.map((line) => {
      const m = menuMap.get(line.menuItemId);
      if (!m) throw new Error(`Missing item ${line.menuItemId}`);
      const delta = line.modifiers.reduce((s, mod) => s + (mod.priceDelta || 0), 0);
      const unitPrice = m.price + delta;
      return {
        menuItemId: m.id,
        name: m.name,
        unitPrice,
        quantity: line.quantity,
        modifiersJson: JSON.stringify(line.modifiers),
        note: line.note || null,
        lineTotal: unitPrice * line.quantity,
      };
    });

    const subtotal = orderItemsData.reduce((s, i) => s + i.lineTotal, 0);
    let discountAmt = 0;
    if (offer && offer.isActive && subtotal >= offer.minOrderAmount) {
      discountAmt =
        offer.discountType === "PERCENT"
          ? Number(((subtotal * offer.discountValue) / 100).toFixed(2))
          : Math.min(subtotal, offer.discountValue);
    }

    const totals = calculateBillTotals({
      subtotal,
      discountAmt,
      gstEnabled: settings.gstEnabled,
      gstPercent: settings.gstPercent,
    });

    const todayKey = getTodayKey();
    const [maxTokenRow, inProcessCount] = await Promise.all([
      prisma.order.findFirst({
        where: { queueDate: todayKey, queueToken: { not: null } },
        orderBy: { queueToken: "desc" },
        select: { queueToken: true },
      }),
      prisma.order.count({
        where: { status: { in: ["IN_PROCESS", "PREPARING"] } },
      }),
    ]);
    const nextToken = (maxTokenRow?.queueToken ?? 0) + 1;
    const startNow = inProcessCount === 0 && settings.autoPromoteQueue;
    const now = new Date();

    const order = await prisma.order.create({
      data: {
        orderNumber: (lastOrder?.orderNumber ?? 1000) + 1,
        kotNumber: (lastOrder?.kotNumber ?? 0) + 1,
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
      await prisma.floorTable.update({
        where: { id: parsed.data.tableId },
        data: { status: "ORDERING" },
      });
      liveBus.emit("table:updated", { id: parsed.data.tableId, status: "ORDERING" });
    }

    liveBus.emit("order:created", { id: order.id, orderNumber: order.orderNumber, queueToken: nextToken });
    liveBus.emit("queue:updated", { id: order.id, status: order.status });
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    console.error("Create order error:", err);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}
