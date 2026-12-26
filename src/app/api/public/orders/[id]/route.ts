import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  computeQueueMetaMap,
  formatQueueToken,
  getTodayKey,
  interpolateWarmMessage,
  normalizeOrderStatus,
} from "@/lib/queue";
import { buildUpiUri, generateQrDataUrl } from "@/lib/upi";
import { toNum } from "@/lib/money";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const [order, settings, activeQueueOrders] = await Promise.all([
      prisma.order.findUnique({
        where: { id },
        include: {
          items: { include: { menuItem: { select: { prepMinutes: true } } } },
          table: { select: { id: true, code: true, label: true } },
          customer: { select: { name: true, phone: true, stamps: true, birthday: true } },
        },
      }),
      prisma.restaurantSettings.findUnique({ where: { id: "default" } }),
      prisma.order.findMany({
        where: {
          status: { in: ["QUEUED", "IN_PROCESS", "NEW", "PREPARING", "READY"] },
          queueDate: getTodayKey(),
        },
        include: {
          items: { include: { menuItem: { select: { prepMinutes: true } } } },
        },
      }),
    ]);

    if (!order || !settings) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const queueInput = activeQueueOrders.map((o) => ({
      id: o.id,
      status: o.status,
      queuedAt: o.queuedAt,
      startedAt: o.startedAt,
      createdAt: o.createdAt,
      items: o.items.map((i) => ({
        quantity: i.quantity,
        prepMinutes: i.menuItem?.prepMinutes ?? 6,
      })),
    }));

    const metaMap = computeQueueMetaMap(queueInput);
    const meta = metaMap.get(order.id) ?? {
      queuePosition: 0,
      ordersAhead: 0,
      etaMin: 0,
      etaMax: 0,
    };

    const normalized = normalizeOrderStatus(order.status);
    const tokenLabel = formatQueueToken(order.queueToken);
    const tableLabel = order.table?.code ?? "Counter";
    const guestLabel = order.guestName || order.customer?.name || "friend";
    const etaLabel = meta.etaMax > 0 ? `${meta.etaMin}–${meta.etaMax} min` : "shortly";

    const vars = {
      name: guestLabel,
      position: String(meta.queuePosition),
      token: tokenLabel,
      table: tableLabel,
      eta: etaLabel,
      restaurant: settings.name,
    };

    const warmMessage =
      normalized === "DELIVERED"
        ? interpolateWarmMessage(settings.msgDelivered, vars)
        : normalized === "IN_PROCESS"
        ? interpolateWarmMessage(settings.msgInProcess, vars)
        : interpolateWarmMessage(settings.msgQueued, vars);

    const upiUri = buildUpiUri({
      upiId: settings.upiId,
      payeeName: settings.upiPayeeName || settings.name,
      amount: toNum(order.total),
      note: `Order #${order.orderNumber} ${tableLabel}`,
    });

    const upiQrDataUrl =
      normalized === "AWAITING_PAYMENT" || order.paymentStatus === "PENDING_VERIFY"
        ? await generateQrDataUrl(upiUri, 280)
        : null;

    return NextResponse.json({
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        kotNumber: order.kotNumber,
        status: normalized,
        rawStatus: order.status,
        paymentStatus: order.paymentStatus,
        paymentMode: order.paymentMode,
        utrRef: order.utrRef,
        queueToken: order.queueToken,
        tokenLabel,
        queuePosition: meta.queuePosition,
        ordersAhead: meta.ordersAhead,
        etaMin: meta.etaMin,
        etaMax: meta.etaMax,
        warmMessage,
        subtotal: toNum(order.subtotal),
        discountAmt: toNum(order.discountAmt),
        taxAmt: toNum(order.taxAmt),
        total: toNum(order.total),
        notes: order.notes,
        guestName: guestLabel,
        customerPhone: order.customer?.phone
          ? `••••••${order.customer.phone.slice(-4)}`
          : null,
        hasBirthday: Boolean(order.customer?.birthday),
        table: order.table,
        createdAt: order.createdAt.toISOString(),
        queuedAt: order.queuedAt?.toISOString() ?? null,
        startedAt: order.startedAt?.toISOString() ?? null,
        deliveredAt: order.deliveredAt?.toISOString() ?? null,
        items: order.items.map((i) => ({
          id: i.id,
          name: i.name,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          lineTotal: i.lineTotal,
          modifiersJson: i.modifiersJson,
        })),
      },
      restaurant: {
        name: settings.name,
        tagline: settings.tagline,
        monogram: settings.monogram,
        accentPreset: settings.accentPreset,
        currencySymbol: settings.currencySymbol,
        locale: settings.locale,
        upiId: settings.upiId,
        upiPayeeName: settings.upiPayeeName,
        gstEnabled: settings.gstEnabled,
        gstPercent: settings.gstPercent,
        gstin: settings.gstin,
        receiptFooter: settings.receiptFooter,
        googleReviewEnabled: settings.googleReviewEnabled,
        googleReviewUrl: settings.googleReviewUrl,
        googleReviewMinStars: settings.googleReviewMinStars,
      },
      payment: {
        upiUri,
        upiQrDataUrl,
      },
      queueSummary: {
        totalActive: activeQueueOrders.length,
        inProcessCount: activeQueueOrders.filter((o) => normalizeOrderStatus(o.status) === "IN_PROCESS").length,
      },
    });
  } catch (err) {
    console.error("Public order detail error:", err);
    return NextResponse.json({ error: "Failed to load order" }, { status: 500 });
  }
}
