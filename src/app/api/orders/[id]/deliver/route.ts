import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";
import { formatQueueToken } from "@/lib/queue";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const target = await prisma.order.findUnique({
      where: { id },
      include: { table: { select: { id: true, code: true } } },
    });

    if (!target) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const now = new Date();
    const result = await prisma.$transaction(async (tx) => {
      // Atomic status claim ensures double-taps cannot award duplicate stamps or double-promote.
      const claimed = await tx.order.updateMany({
        where: { id, status: { not: "DELIVERED" } },
        data: {
          status: "DELIVERED",
          deliveredAt: now,
          completedAt: now,
        },
      });

      if (claimed.count === 0) {
        const existingDelivered = await tx.order.findUnique({
          where: { id },
          include: {
            items: true,
            table: { select: { id: true, code: true, label: true } },
          },
        });
        return { delivered: existingDelivered, promoted: null, alreadyDelivered: true };
      }

      const [settings, offer] = await Promise.all([
        tx.restaurantSettings.findUnique({ where: { id: "default" } }),
        tx.offerConfig.findUnique({ where: { id: "default" } }),
      ]);

      const shouldAwardStamp =
        Boolean(target.customerId) &&
        Boolean(offer?.stampEnabled) &&
        !target.stampRedeemed &&
        target.total >= (offer?.stampMinBill ?? 0);

      if (shouldAwardStamp && target.customerId) {
        const stamped = await tx.order.updateMany({
          where: { id, stampsEarned: 0 },
          data: { stampsEarned: 1 },
        });
        if (stamped.count === 1) {
          await tx.customer.update({
            where: { id: target.customerId },
            data: { stamps: { increment: 1 } },
          });
        }
      }

      const delivered = await tx.order.findUniqueOrThrow({
        where: { id },
        include: {
          items: true,
          table: { select: { id: true, code: true, label: true } },
        },
      });

      // Free table if no other active orders remain on it
      if (target.tableId) {
        const remaining = await tx.order.count({
          where: {
            tableId: target.tableId,
            id: { not: id },
            status: { in: ["QUEUED", "IN_PROCESS", "NEW", "PREPARING", "READY"] },
          },
        });
        if (remaining === 0) {
          await tx.floorTable.update({
            where: { id: target.tableId },
            data: { status: "EMPTY" },
          });
        }
      }

      // Auto-promote oldest QUEUED order to IN_PROCESS
      let promoted = null;
      if (settings?.autoPromoteQueue ?? true) {
        const nextQueued = await tx.order.findFirst({
          where: {
            id: { not: id },
            status: { in: ["QUEUED", "NEW", "READY"] },
          },
          orderBy: [{ queuedAt: "asc" }, { createdAt: "asc" }],
        });

        if (nextQueued) {
          promoted = await tx.order.update({
            where: { id: nextQueued.id },
            data: {
              status: "IN_PROCESS",
              startedAt: now,
            },
            include: {
              table: { select: { id: true, code: true, label: true } },
            },
          });
        }
      }

      return { delivered, promoted, alreadyDelivered: false };
    });

    if (result.alreadyDelivered || !result.delivered) {
      return NextResponse.json({
        delivered: result.delivered,
        promoted: null,
        alreadyDelivered: true,
      });
    }

    liveBus.emit("order:delivered", {
      id: result.delivered.id,
      tokenLabel: formatQueueToken(result.delivered.queueToken),
      promotedId: result.promoted?.id ?? null,
      promotedTokenLabel: result.promoted ? formatQueueToken(result.promoted.queueToken) : null,
    });
    liveBus.emit("queue:updated", {
      deliveredId: result.delivered.id,
      promotedId: result.promoted?.id ?? null,
    });
    if (target.tableId) {
      liveBus.emit("table:updated", { id: target.tableId });
    }
    liveBus.emit("accounting:updated", { orderId: result.delivered.id });

    return NextResponse.json({
      delivered: result.delivered,
      promoted: result.promoted,
    });
  } catch (err) {
    console.error("Deliver order error:", err);
    return NextResponse.json({ error: "Could not mark order delivered" }, { status: 500 });
  }
}
