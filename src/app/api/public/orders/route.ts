import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { birthdayDateFromDayMonth, calculateBillTotals } from "@/lib/format";
import { nextCounterValue } from "@/lib/counters";
import { decrementStockForItems, InventoryError } from "@/lib/inventory";
import { liveBus } from "@/lib/events";
import { PricingError, resolveOrderItems } from "@/lib/order-pricing";
import { enforceRateLimit, PUBLIC_ORDER_RULE } from "@/lib/rate-limit";
import { toNum } from "@/lib/money";

const orderItemSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(50),
  modifiers: z
    .array(z.object({ label: z.string().max(80), priceDelta: z.number().optional() }))
    .optional()
    .default([]),
  note: z.string().max(160).optional(),
});

const publicOrderSchema = z.object({
  tableCode: z.string().min(1),
  guestName: z.string().max(80).optional(),
  phone: z.string().max(20).optional(),
  birthdayDay: z.number().int().min(1).max(31).nullable().optional(),
  birthdayMonth: z.number().int().min(1).max(12).nullable().optional(),
  redeemStamps: z.boolean().optional().default(false),
  notes: z.string().max(300).optional(),
  items: z.array(orderItemSchema).min(1),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = publicOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid order payload" }, { status: 400 });
    }

    const { tableCode, guestName, phone, birthdayDay, birthdayMonth, redeemStamps, notes, items } = parsed.data;
    const normalizedCode = tableCode.trim().toUpperCase();

    const limited = await enforceRateLimit(request, PUBLIC_ORDER_RULE, normalizedCode);
    if (limited) return limited;

    const [table, settings, offer, menuRows] = await Promise.all([
      prisma.floorTable.findFirst({ where: { code: normalizedCode } }),
      prisma.restaurantSettings.findUnique({ where: { id: "default" } }),
      prisma.offerConfig.findUnique({ where: { id: "default" } }),
      prisma.menuItem.findMany({
        where: { id: { in: items.map((i) => i.menuItemId) } },
      }),
    ]);

    if (!table || !settings) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    let orderItemsData;
    try {
      orderItemsData = resolveOrderItems(menuRows, items, { enforceAvailability: true });
    } catch (e) {
      if (e instanceof PricingError) {
        return NextResponse.json({ error: e.message }, { status: 400 });
      }
      throw e;
    }

    const subtotal = orderItemsData.reduce((s, i) => s + i.lineTotal, 0);

    let customerId: string | null = null;
    const cleanPhone = phone?.replace(/\D/g, "") ?? "";
    const birthdayDate = birthdayDateFromDayMonth(birthdayDay, birthdayMonth);
    if (cleanPhone.length >= 10) {
      const existing = await prisma.customer.findFirst({ where: { phone: cleanPhone } });
      if (existing) {
        customerId = existing.id;
        if (birthdayDate || guestName?.trim()) {
          await prisma.customer.update({
            where: { id: existing.id },
            data: {
              ...(birthdayDate ? { birthday: birthdayDate } : {}),
              ...(guestName?.trim() && existing.name.startsWith("Guest ") ? { name: guestName.trim() } : {}),
            },
          });
        }
      } else {
        const created = await prisma.customer.create({
          data: {
            name: guestName?.trim() || `Guest ${cleanPhone.slice(-4)}`,
            phone: cleanPhone,
            birthday: birthdayDate,
          },
        });
        customerId = created.id;
      }
    }

    // Create atomically inside one transaction: stock decrement + conditional stamp debit + monotonic order/KOT numbers.
    let stockChangedIds: string[] = [];
    const order = await prisma.$transaction(async (tx) => {
      stockChangedIds = await decrementStockForItems(
        tx,
        orderItemsData.map((i) => ({
          menuItemId: i.menuItemId,
          name: i.name,
          quantity: i.quantity,
        })),
        `QR ${normalizedCode}`
      );

      let discountAmt = 0;
      let appliedStampRedeem = false;

      if (redeemStamps && customerId && offer && offer.stampEnabled && offer.stampTarget > 0) {
        const debited = await tx.customer.updateMany({
          where: { id: customerId, stamps: { gte: offer.stampTarget } },
          data: { stamps: { decrement: offer.stampTarget } },
        });
        if (debited.count === 1) {
          const pctDiscount = (subtotal * (toNum(offer.stampRewardPercent) || 50)) / 100;
          const capVal = toNum(offer.stampMaxDiscount);
          const cap = capVal > 0 ? capVal : subtotal;
          discountAmt = Number(Math.min(subtotal, pctDiscount, cap).toFixed(2));
          appliedStampRedeem = true;
        }
      }

      if (!appliedStampRedeem && offer && offer.isActive && subtotal >= toNum(offer.minOrderAmount)) {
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

      const [nextOrderNumber, nextKotNumber] = await Promise.all([
        nextCounterValue(tx, { scope: "ORDER_NUMBER", dateKey: "GLOBAL", seedFloor: 1000 }),
        nextCounterValue(tx, { scope: "KOT_NUMBER", dateKey: "GLOBAL", seedFloor: 0 }),
      ]);

      return tx.order.create({
        data: {
          orderNumber: nextOrderNumber,
          kotNumber: nextKotNumber,
          source: "QR",
          status: "AWAITING_PAYMENT",
          tableId: table.id,
          customerId,
          guestName: guestName?.trim() || table.label,
          notes: notes?.trim() || null,
          subtotal: totals.subtotal,
          discountAmt: totals.discountAmt,
          taxAmt: totals.taxAmt,
          total: totals.total,
          paymentStatus: "UNPAID",
          stampRedeemed: appliedStampRedeem,
          items: { create: orderItemsData },
        },
        include: {
          items: true,
          table: { select: { id: true, code: true, label: true } },
        },
      });
    });

    if (stockChangedIds.length > 0) {
      liveBus.emit("menu:updated", { ids: stockChangedIds });
    }

    return NextResponse.json(
      {
        order,
        orderId: order.id,
        tableCode: table.code,
        redirectUrl: `/t/${encodeURIComponent(table.code)}/order/${order.id}`,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof InventoryError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("Public order error:", err);
    return NextResponse.json({ error: "Could not place order" }, { status: 500 });
  }
}
