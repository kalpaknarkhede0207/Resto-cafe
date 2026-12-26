import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";
import { birthdayDateFromDayMonth, calculateBillTotals } from "@/lib/format";
import { toNum } from "@/lib/money";

const settleSchema = z.object({
  paymentMode: z.enum(["CASH", "UPI", "SPLIT", "UDHAAR"]),
  cashPaid: z.number().min(0).optional(),
  upiPaid: z.number().min(0).optional(),
  discountAmt: z.number().min(0).optional(),
  tipAmt: z.number().min(0).optional(),
  customerId: z.string().nullable().optional(),
  customerName: z.string().max(80).optional(),
  customerPhone: z.string().max(20).optional(),
  birthdayDay: z.number().int().min(1).max(31).nullable().optional(),
  birthdayMonth: z.number().int().min(1).max(12).nullable().optional(),
  awardStamp: z.boolean().optional().default(true),
  redeemStamp: z.boolean().optional().default(false),
  freeTable: z.boolean().optional().default(true),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = settleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid settlement payload" }, { status: 400 });
    }

    const [order, settings, offer] = await Promise.all([
      prisma.order.findUnique({ where: { id }, include: { items: true } }),
      prisma.restaurantSettings.findUnique({ where: { id: "default" } }),
      prisma.offerConfig.findUnique({ where: { id: "default" } }),
    ]);

    if (!order || !settings) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const totals = calculateBillTotals({
      subtotal: toNum(order.subtotal),
      discountAmt: parsed.data.discountAmt ?? toNum(order.discountAmt),
      gstEnabled: settings.gstEnabled,
      gstPercent: settings.gstPercent,
      tipAmt: parsed.data.tipAmt ?? toNum(order.tipAmt),
    });

    let cashPaid = 0;
    let upiPaid = 0;
    let udhaarAdded = 0;
    let paymentStatus: "PAID" | "UDHAAR" = "PAID";

    if (parsed.data.paymentMode === "CASH") {
      cashPaid = totals.total;
    } else if (parsed.data.paymentMode === "UPI") {
      upiPaid = totals.total;
    } else if (parsed.data.paymentMode === "SPLIT") {
      cashPaid = Math.min(totals.total, Math.max(0, parsed.data.cashPaid ?? 0));
      upiPaid = Math.max(0, Number((totals.total - cashPaid).toFixed(2)));
    } else if (parsed.data.paymentMode === "UDHAAR") {
      udhaarAdded = totals.total;
      paymentStatus = "UDHAAR";
    }

    // Resolve or create customer if phone provided or Udhaar selected
    let customerId = parsed.data.customerId || order.customerId || null;
    if (!customerId && parsed.data.customerPhone) {
      const cleanPhone = parsed.data.customerPhone.replace(/\D/g, "");
      const birthday = birthdayDateFromDayMonth(parsed.data.birthdayDay, parsed.data.birthdayMonth);
      if (cleanPhone.length >= 10) {
        const found = await prisma.customer.findFirst({ where: { phone: cleanPhone } });
        if (found) {
          customerId = found.id;
          if (birthday) {
            await prisma.customer.update({ where: { id: found.id }, data: { birthday } });
          }
        } else {
          const created = await prisma.customer.create({
            data: {
              name: parsed.data.customerName?.trim() || `Guest ${cleanPhone.slice(-4)}`,
              phone: cleanPhone,
              birthday,
            },
          });
          customerId = created.id;
        }
      }
    }

    if (parsed.data.paymentMode === "UDHAAR" && !customerId) {
      return NextResponse.json(
        { error: "Please select or add a customer to record Udhaar." },
        { status: 400 }
      );
    }

    let stampsEarned = 0;
    if (
      customerId &&
      offer &&
      offer.stampEnabled &&
      parsed.data.awardStamp &&
      !parsed.data.redeemStamp &&
      totals.total >= toNum(offer.stampMinBill)
    ) {
      stampsEarned = 1;
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const saved = await tx.order.update({
        where: { id: order.id },
        data: {
          subtotal: totals.subtotal,
          discountAmt: totals.discountAmt,
          taxAmt: totals.taxAmt,
          tipAmt: totals.tipAmt,
          total: totals.total,
          paymentStatus,
          paymentMode: parsed.data.paymentMode,
          cashPaid,
          upiPaid,
          udhaarAdded,
          customerId,
          stampsEarned,
          stampRedeemed: Boolean(parsed.data.redeemStamp),
          status: order.status === "QUEUED" || order.status === "IN_PROCESS" ? order.status : "DELIVERED",
          paymentVerifiedAt: paymentStatus === "PAID" ? new Date() : null,
          deliveredAt: order.deliveredAt ?? (order.status === "QUEUED" || order.status === "IN_PROCESS" ? null : new Date()),
          completedAt: order.completedAt ?? (order.status === "QUEUED" || order.status === "IN_PROCESS" ? null : new Date()),
        },
        include: {
          items: true,
          table: { select: { id: true, code: true, label: true } },
          customer: {
            select: { id: true, name: true, phone: true, stamps: true, udhaarDue: true },
          },
        },
      });

      if (customerId) {
        let redeemed = false;
        if (parsed.data.redeemStamp && offer && offer.stampTarget > 0) {
          const debited = await tx.customer.updateMany({
            where: { id: customerId, stamps: { gte: offer.stampTarget } },
            data: { stamps: { decrement: offer.stampTarget } },
          });
          redeemed = debited.count === 1;
        }
        await tx.customer.update({
          where: { id: customerId },
          data: {
            totalVisits: { increment: 1 },
            totalSpent: { increment: totals.total },
            udhaarDue: { increment: udhaarAdded },
            ...(stampsEarned > 0 && !redeemed ? { stamps: { increment: stampsEarned } } : {}),
          },
        });

        if (udhaarAdded > 0) {
          await tx.udhaarLedger.create({
            data: {
              customerId,
              type: "DEBIT",
              amount: udhaarAdded,
              mode: "ORDER",
              orderId: order.id,
              note: `Bill #${order.orderNumber}`,
            },
          });
        }
      }

      if (order.tableId && parsed.data.freeTable) {
        const remaining = await tx.order.count({
          where: {
            tableId: order.tableId,
            id: { not: order.id },
            status: { in: ["NEW", "PREPARING", "READY"] },
          },
        });
        if (remaining === 0) {
          await tx.floorTable.update({
            where: { id: order.tableId },
            data: { status: "EMPTY" },
          });
        }
      }

      return saved;
    });

    liveBus.emit("order:updated", { id: updatedOrder.id, status: "COMPLETED" });
    liveBus.emit("table:updated", { id: order.tableId });
    liveBus.emit("customer:updated", { id: customerId });
    liveBus.emit("accounting:updated", { orderId: updatedOrder.id });

    return NextResponse.json({ order: updatedOrder });
  } catch (err) {
    console.error("Settle order error:", err);
    return NextResponse.json({ error: "Could not settle bill" }, { status: 500 });
  }
}
