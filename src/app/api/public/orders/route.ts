import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { birthdayDateFromDayMonth, calculateBillTotals } from "@/lib/format";

const orderItemSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(50),
  modifiers: z
    .array(z.object({ label: z.string(), priceDelta: z.number() }))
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

    const [table, settings, offer, menuRows, lastOrder] = await Promise.all([
      prisma.floorTable.findFirst({ where: { code: normalizedCode } }),
      prisma.restaurantSettings.findUnique({ where: { id: "default" } }),
      prisma.offerConfig.findUnique({ where: { id: "default" } }),
      prisma.menuItem.findMany({
        where: { id: { in: items.map((i) => i.menuItemId) } },
      }),
      prisma.order.findFirst({ orderBy: { orderNumber: "desc" } }),
    ]);

    if (!table || !settings) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    const menuMap = new Map(menuRows.map((m) => [m.id, m]));
    const orderItemsData = items.map((line) => {
      const m = menuMap.get(line.menuItemId);
      if (!m) {
        throw new Error(`Menu item missing: ${line.menuItemId}`);
      }
      const modDelta = line.modifiers.reduce((s, mod) => s + (mod.priceDelta || 0), 0);
      const unitPrice = m.price + modDelta;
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

    let customerId: string | null = null;
    let existingStamps = 0;
    const cleanPhone = phone?.replace(/\D/g, "") ?? "";
    const birthdayDate = birthdayDateFromDayMonth(birthdayDay, birthdayMonth);
    if (cleanPhone.length >= 10) {
      const existing = await prisma.customer.findFirst({ where: { phone: cleanPhone } });
      if (existing) {
        customerId = existing.id;
        existingStamps = existing.stamps;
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

    // Apply either the 10-order 50% loyalty reward OR the active discount offer
    let discountAmt = 0;
    let appliedStampRedeem = false;
    if (
      redeemStamps &&
      customerId &&
      offer &&
      offer.stampEnabled &&
      existingStamps >= offer.stampTarget
    ) {
      const pctDiscount = (subtotal * (offer.stampRewardPercent || 50)) / 100;
      const cap = offer.stampMaxDiscount > 0 ? offer.stampMaxDiscount : subtotal;
      discountAmt = Number(Math.min(subtotal, pctDiscount, cap).toFixed(2));
      appliedStampRedeem = true;
    } else if (offer && offer.isActive && subtotal >= offer.minOrderAmount) {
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

    const nextOrderNumber = (lastOrder?.orderNumber ?? 1000) + 1;
    const nextKotNumber = (lastOrder?.kotNumber ?? 0) + 1;

    // Create in AWAITING_PAYMENT so abandoned unpaid carts never clutter the owner's queue.
    const order = await prisma.$transaction(async (tx) => {
      if (appliedStampRedeem && customerId && offer) {
        await tx.customer.update({
          where: { id: customerId },
          data: { stamps: Math.max(0, existingStamps - offer.stampTarget) },
        });
      }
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
    console.error("Public order error:", err);
    return NextResponse.json({ error: "Could not place order" }, { status: 500 });
  }
}
