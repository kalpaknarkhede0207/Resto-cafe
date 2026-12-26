import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const requestedMode =
      body && (body.paymentMode === "CASH" || body.paymentMode === "UPI")
        ? (body.paymentMode as "CASH" | "UPI")
        : null;

    const [order, offer] = await Promise.all([
      prisma.order.findUnique({ where: { id } }),
      prisma.offerConfig.findUnique({ where: { id: "default" } }),
    ]);

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.paymentStatus === "PAID") {
      return NextResponse.json({ order, alreadyPaid: true });
    }

    const mode = requestedMode ?? (order.paymentMode === "CASH" ? "CASH" : "UPI");
    const cashPaid = mode === "CASH" ? order.total : 0;
    const upiPaid = mode === "UPI" ? order.total : 0;

    const txResult = await prisma.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({
        where: { id, paymentStatus: { not: "PAID" } },
        data: {
          paymentStatus: "PAID",
          paymentMode: mode,
          cashPaid,
          upiPaid,
          paymentVerifiedAt: new Date(),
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
        return { order: current, alreadyPaid: true };
      }

      const earnStamp =
        Boolean(order.customerId) &&
        Boolean(offer?.stampEnabled) &&
        !order.stampRedeemed &&
        order.total >= (offer?.stampMinBill ?? 0);

      let awarded = false;
      if (earnStamp) {
        const stamped = await tx.order.updateMany({
          where: { id, stampsEarned: 0 },
          data: { stampsEarned: 1 },
        });
        awarded = stamped.count === 1;
      }

      const saved = await tx.order.findUniqueOrThrow({
        where: { id },
        include: {
          items: true,
          table: { select: { id: true, code: true, label: true } },
        },
      });

      if (order.customerId) {
        await tx.customer.update({
          where: { id: order.customerId },
          data: {
            totalVisits: { increment: 1 },
            totalSpent: { increment: order.total },
            ...(awarded ? { stamps: { increment: 1 } } : {}),
          },
        });
      }

      return { order: saved, alreadyPaid: false };
    });

    if (txResult.alreadyPaid || !txResult.order) {
      return NextResponse.json({ order: txResult.order, alreadyPaid: true });
    }

    const updated = txResult.order;
    liveBus.emit("order:updated", { id: updated.id, paymentStatus: "PAID" });
    liveBus.emit("accounting:updated", { orderId: updated.id });
    if (order.customerId) liveBus.emit("customer:updated", { id: order.customerId });

    return NextResponse.json({ order: updated });
  } catch (err) {
    console.error("Verify payment error:", err);
    return NextResponse.json({ error: "Could not verify payment" }, { status: 500 });
  }
}
