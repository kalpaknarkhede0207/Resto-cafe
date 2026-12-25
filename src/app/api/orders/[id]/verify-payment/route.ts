import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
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
    const earnStamp =
      Boolean(order.customerId) &&
      Boolean(offer?.stampEnabled) &&
      order.stampsEarned === 0 &&
      order.total >= (offer?.stampMinBill ?? 0);

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.order.update({
        where: { id },
        data: {
          paymentStatus: "PAID",
          paymentMode: mode,
          cashPaid,
          upiPaid,
          paymentVerifiedAt: new Date(),
          stampsEarned: earnStamp ? 1 : order.stampsEarned,
        },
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
            ...(earnStamp ? { stamps: { increment: 1 } } : {}),
          },
        });
      }

      return saved;
    });

    liveBus.emit("order:updated", { id: updated.id, paymentStatus: "PAID" });
    liveBus.emit("accounting:updated", { orderId: updated.id });
    if (order.customerId) liveBus.emit("customer:updated", { id: order.customerId });

    return NextResponse.json({ order: updated });
  } catch (err) {
    console.error("Verify payment error:", err);
    return NextResponse.json({ error: "Could not verify payment" }, { status: 500 });
  }
}
