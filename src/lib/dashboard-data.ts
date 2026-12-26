import { prisma } from "./prisma";
import { attachQueueMeta } from "./queue";
import { averageSeconds } from "./split-bill";
import { toNum } from "./money";
import type {
  AccountingSummaryDTO,
  DashboardSnapshot,
  SerializedSettings,
} from "./types";

export function serializeSettings(s: {
  id: string;
  name: string;
  tagline: string;
  monogram: string;
  logoUrl: string | null;
  accentPreset: string;
  currencySymbol: string;
  locale: string;
  gstEnabled: boolean;
  gstPercent: number;
  gstin: string | null;
  upiId: string;
  upiPayeeName: string;
  thermalPaperWidth: string;
  receiptFooter: string;
  prepWarnMinutes: number;
  prepUrgentMinutes: number;
  whatsappUdhaarTpl: string;
  whatsappBirthdayTpl: string;
  autoPromoteQueue: boolean;
  msgQueued: string;
  msgInProcess: string;
  msgDelivered: string;
  publicBaseUrl: string | null;
  googleReviewEnabled: boolean;
  googleReviewUrl: string | null;
  googleReviewMinStars: number;
  adminEmail: string;
}): SerializedSettings {
  return {
    id: s.id,
    name: s.name,
    tagline: s.tagline,
    monogram: s.monogram,
    logoUrl: s.logoUrl,
    accentPreset: s.accentPreset,
    currencySymbol: s.currencySymbol,
    locale: s.locale,
    gstEnabled: s.gstEnabled,
    gstPercent: s.gstPercent,
    gstin: s.gstin,
    upiId: s.upiId,
    upiPayeeName: s.upiPayeeName,
    thermalPaperWidth: s.thermalPaperWidth,
    receiptFooter: s.receiptFooter,
    prepWarnMinutes: s.prepWarnMinutes,
    prepUrgentMinutes: s.prepUrgentMinutes,
    whatsappUdhaarTpl: s.whatsappUdhaarTpl,
    whatsappBirthdayTpl: s.whatsappBirthdayTpl,
    autoPromoteQueue: s.autoPromoteQueue,
    msgQueued: s.msgQueued,
    msgInProcess: s.msgInProcess,
    msgDelivered: s.msgDelivered,
    publicBaseUrl: s.publicBaseUrl,
    googleReviewEnabled: s.googleReviewEnabled,
    googleReviewUrl: s.googleReviewUrl,
    googleReviewMinStars: s.googleReviewMinStars,
    adminEmail: s.adminEmail,
  };
}

function getRangeStart(range: "today" | "7d" | "30d"): Date {
  const now = new Date();
  if (range === "today") {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  }
  const days = range === "7d" ? 7 : 30;
  return new Date(now.getTime() - days * 86400000);
}

export async function buildAccountingSummary(
  range: "today" | "7d" | "30d" = "today"
): Promise<AccountingSummaryDTO> {
  const since = getRangeStart(range);

  const [orders, expenses, allRatings, categories, menuItems] = await Promise.all([
    prisma.order.findMany({
      where: {
        createdAt: { gte: since },
        status: { not: "CANCELLED" },
      },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.expense.findMany({
      where: { incurredAt: { gte: since } },
      orderBy: { incurredAt: "desc" },
    }),
    prisma.rating.findMany({
      where: { createdAt: { gte: since } },
    }),
    prisma.menuCategory.findMany(),
    prisma.menuItem.findMany({ select: { id: true, categoryId: true } }),
  ]);

  const catNameById = new Map(categories.map((c) => [c.id, c.name]));
  const itemCatMap = new Map(menuItems.map((m) => [m.id, catNameById.get(m.categoryId) ?? "Other"]));

  let totalRevenue = 0;
  let cashCollected = 0;
  let upiCollected = 0;
  let udhaarAdded = 0;

  const hourBuckets = new Map<number, { revenue: number; orders: number }>();
  for (let h = 8; h <= 23; h++) {
    hourBuckets.set(h, { revenue: 0, orders: 0 });
  }

  const categoryTotals = new Map<string, number>();

  for (const o of orders) {
    if (o.paymentStatus === "PAID" || o.paymentStatus === "UDHAAR") {
      totalRevenue += toNum(o.total);
      cashCollected += toNum(o.cashPaid);
      upiCollected += toNum(o.upiPaid);
      udhaarAdded += toNum(o.udhaarAdded);
    }

    const hr = new Date(o.createdAt).getHours();
    const bucket = hourBuckets.get(hr) ?? { revenue: 0, orders: 0 };
    bucket.orders += 1;
    bucket.revenue += toNum(o.total);
    hourBuckets.set(hr, bucket);

    for (const item of o.items) {
      const catName = (item.menuItemId && itemCatMap.get(item.menuItemId)) || "Other";
      categoryTotals.set(catName, (categoryTotals.get(catName) ?? 0) + toNum(item.lineTotal));
    }
  }

  const totalExpenses = expenses.reduce((sum, e) => sum + toNum(e.amount), 0);
  const netProfit = totalRevenue - totalExpenses;
  const ratingCount = allRatings.length;
  const avgRating =
    ratingCount > 0
      ? Number((allRatings.reduce((sum, r) => sum + r.stars, 0) / ratingCount).toFixed(1))
      : 0;

  const hourlyRevenue = Array.from(hourBuckets.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([hour, data]) => ({
      hour: hour === 0 ? "12a" : hour < 12 ? `${hour}a` : hour === 12 ? "12p" : `${hour - 12}p`,
      revenue: Math.round(data.revenue),
      orders: data.orders,
    }));

  const categoryRevenue = Array.from(categoryTotals.entries())
    .map(([name, value]) => ({ name, value: Math.round(value) }))
    .sort((a, b) => b.value - a.value);

  const paymentSplit = [
    { name: "Cash", value: Math.round(cashCollected), color: "#15803D" },
    { name: "UPI", value: Math.round(upiCollected), color: "#C25934" },
    { name: "Udhaar", value: Math.round(udhaarAdded), color: "#B45309" },
  ];

  return {
    range,
    totalRevenue: Number(totalRevenue.toFixed(2)),
    totalOrders: orders.length,
    avgOrderValue: orders.length > 0 ? Math.round(totalRevenue / orders.length) : 0,
    cashCollected: Number(cashCollected.toFixed(2)),
    upiCollected: Number(upiCollected.toFixed(2)),
    udhaarAdded: Number(udhaarAdded.toFixed(2)),
    totalExpenses: Number(totalExpenses.toFixed(2)),
    netProfit: Number(netProfit.toFixed(2)),
    avgRating,
    ratingCount,
    hourlyRevenue,
    categoryRevenue,
    paymentSplit,
    expenses: expenses.map((e) => ({
      id: e.id,
      category: e.category,
      description: e.description,
      amount: toNum(e.amount),
      mode: e.mode,
      incurredAt: e.incurredAt.toISOString(),
    })),
  };
}

export async function getDashboardSnapshot(): Promise<DashboardSnapshot> {
  const [settingsRow, offerRow, promoOffers, tables, categories, orders, customers, waiterCalls, staffRows, ratings, accounting] =
    await Promise.all([
      prisma.restaurantSettings.findUnique({ where: { id: "default" } }),
      prisma.offerConfig.findUnique({ where: { id: "default" } }),
      prisma.promoOffer.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.floorTable.findMany({ orderBy: { code: "asc" } }),
      prisma.menuCategory.findMany({
        orderBy: { sortOrder: "asc" },
        include: { items: { orderBy: { name: "asc" } } },
      }),
      prisma.order.findMany({
        where: { status: { notIn: ["CANCELLED", "AWAITING_PAYMENT"] } },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          items: { include: { menuItem: { select: { prepMinutes: true } } } },
          table: { select: { id: true, code: true, label: true } },
          customer: {
            select: { id: true, name: true, phone: true, stamps: true, udhaarDue: true },
          },
        },
      }),
      prisma.customer.findMany({
        orderBy: [{ udhaarDue: "desc" }, { name: "asc" }],
        include: { ledger: { orderBy: { createdAt: "desc" }, take: 20 } },
      }),
      prisma.waiterCall.findMany({
        where: { status: { in: ["OPEN", "ACKNOWLEDGED"] } },
        orderBy: { createdAt: "desc" },
        include: { table: { select: { id: true, code: true, label: true } } },
      }),
      prisma.staffMember.findMany({
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          phone: true,
          role: true,
          assignedTables: true,
          isActive: true,
          createdAt: true,
        },
      }),
      prisma.rating.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      buildAccountingSummary("today"),
    ]);

  if (!settingsRow) {
    throw new Error("Restaurant settings not initialized. Run seed script.");
  }

  const offer = offerRow ?? {
    id: "default",
    isActive: true,
    title: "10% Off Table QR Orders",
    discountType: "PERCENT",
    discountValue: 10,
    minOrderAmount: 299,
    stampEnabled: true,
    stampTarget: 10,
    stampMinBill: 0,
    stampRewardPercent: 50,
    stampMaxDiscount: 500,
    stampRewardText: "Up to 50% Off Your Order!",
  };

  const now = new Date();
  const startToday = new Date(now);
  startToday.setHours(0, 0, 0, 0);
  const start7d = new Date(now.getTime() - 7 * 24 * 60 * 60_000);
  const [shifts7d, calls7d] = await Promise.all([
    prisma.staffShift.findMany({
      where: { OR: [{ clockOutAt: null }, { clockInAt: { gte: start7d } }] },
      orderBy: { clockInAt: "desc" },
    }),
    prisma.waiterCall.findMany({
      where: { claimedById: { not: null }, createdAt: { gte: start7d } },
      select: {
        claimedById: true,
        createdAt: true,
        acknowledgedAt: true,
        resolvedAt: true,
      },
    }),
  ]);

  const enrichedStaff = staffRows.map((s) => {
    const mShifts = shifts7d.filter((sh) => sh.staffId === s.id);
    const active = mShifts.find((sh) => !sh.clockOutAt) ?? null;
    let msToday = 0;
    let ms7d = 0;
    for (const sh of mShifts) {
      const end = sh.clockOutAt ? sh.clockOutAt.getTime() : now.getTime();
      ms7d += Math.max(0, end - sh.clockInAt.getTime());
      if (end > startToday.getTime()) {
        msToday += Math.max(0, end - Math.max(sh.clockInAt.getTime(), startToday.getTime()));
      }
    }
    const mCalls = calls7d.filter((c) => c.claimedById === s.id);
    const ackSecs = mCalls.map((c) =>
      c.acknowledgedAt ? (c.acknowledgedAt.getTime() - c.createdAt.getTime()) / 1000 : null
    );
    const resSecs = mCalls.map((c) =>
      c.resolvedAt ? (c.resolvedAt.getTime() - c.createdAt.getTime()) / 1000 : null
    );
    return {
      id: s.id,
      name: s.name,
      phone: s.phone,
      role: s.role,
      assignedTables: s.assignedTables,
      isActive: s.isActive,
      createdAt: s.createdAt.toISOString(),
      activeShift: active ? { id: active.id, clockInAt: active.clockInAt.toISOString() } : null,
      hoursToday: Number((msToday / 3_600_000).toFixed(2)),
      hours7d: Number((ms7d / 3_600_000).toFixed(2)),
      callsHandled7d: mCalls.length,
      avgAckSeconds: averageSeconds(ackSecs),
      avgResolveSeconds: averageSeconds(resSecs),
    };
  });

  const openWaiterTableIds = new Set(waiterCalls.map((w) => w.tableId));

  const enrichedTables = tables.map((t) => {
    const activeOrders = orders.filter(
      (o) =>
        o.tableId === t.id &&
        ((o.status !== "COMPLETED" && o.status !== "DELIVERED") ||
          o.paymentStatus === "UNPAID" ||
          o.paymentStatus === "PENDING_VERIFY" ||
          o.paymentStatus === "CASH_PENDING")
    );
    const unpaidTotal = activeOrders
      .filter((o) => o.paymentStatus !== "PAID" && o.paymentStatus !== "UDHAAR")
      .reduce((sum, o) => sum + toNum(o.total), 0);
    return {
      id: t.id,
      code: t.code,
      label: t.label,
      zone: t.zone,
      seats: t.seats,
      shape: t.shape,
      posX: t.posX,
      posY: t.posY,
      status: t.status,
      assignedTo: t.assignedTo,
      activeOrderCount: activeOrders.length,
      unpaidTotal: Number(unpaidTotal.toFixed(2)),
      hasOpenWaiterCall: openWaiterTableIds.has(t.id),
    };
  });

  return {
    settings: serializeSettings(settingsRow),
    offer: {
      id: offer.id,
      isActive: offer.isActive,
      title: offer.title,
      discountType: offer.discountType,
      discountValue: toNum(offer.discountValue),
      minOrderAmount: toNum(offer.minOrderAmount),
      stampEnabled: offer.stampEnabled,
      stampTarget: offer.stampTarget,
      stampMinBill: toNum(offer.stampMinBill),
      stampRewardPercent: toNum(offer.stampRewardPercent),
      stampMaxDiscount: toNum(offer.stampMaxDiscount),
      stampRewardText: offer.stampRewardText,
    },
    promoOffers: promoOffers.map((p) => ({
      id: p.id,
      title: p.title,
      kind: p.kind,
      discountType: p.discountType,
      discountValue: toNum(p.discountValue),
      minOrderAmount: toNum(p.minOrderAmount),
      stampTarget: p.stampTarget,
      rewardText: p.rewardText,
      isActive: p.isActive,
      createdAt: p.createdAt.toISOString(),
    })),
    tables: enrichedTables,
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      sortOrder: c.sortOrder,
      items: c.items.map((m) => ({
        id: m.id,
        categoryId: m.categoryId,
        name: m.name,
        description: m.description,
        price: toNum(m.price),
        isVeg: m.isVeg,
        isAvailable: m.isAvailable,
        prepMinutes: m.prepMinutes,
        imageUrl: m.imageUrl,
        modifiersJson: m.modifiersJson,
        trackInventory: m.trackInventory,
        stockQty: m.stockQty,
        lowStockThreshold: m.lowStockThreshold,
      })),
    })),
    orders: attachQueueMeta(
      orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        kotNumber: o.kotNumber,
        source: o.source,
        status: o.status,
        tableId: o.tableId,
        table: o.table,
        customerId: o.customerId,
        customer: o.customer
          ? {
              ...o.customer,
              udhaarDue: toNum(o.customer.udhaarDue),
            }
          : null,
        guestName: o.guestName,
        notes: o.notes,
        subtotal: toNum(o.subtotal),
        discountAmt: toNum(o.discountAmt),
        taxAmt: toNum(o.taxAmt),
        tipAmt: toNum(o.tipAmt),
        total: toNum(o.total),
        paymentStatus: o.paymentStatus,
        paymentMode: o.paymentMode,
        cashPaid: toNum(o.cashPaid),
        upiPaid: toNum(o.upiPaid),
        udhaarAdded: toNum(o.udhaarAdded),
        stampsEarned: o.stampsEarned,
        stampRedeemed: o.stampRedeemed,
        queueToken: o.queueToken,
        queueDate: o.queueDate,
        utrRef: o.utrRef,
        queuedAt: o.queuedAt ? o.queuedAt.toISOString() : null,
        startedAt: o.startedAt ? o.startedAt.toISOString() : null,
        deliveredAt: o.deliveredAt ? o.deliveredAt.toISOString() : null,
        paymentVerifiedAt: o.paymentVerifiedAt ? o.paymentVerifiedAt.toISOString() : null,
        createdAt: o.createdAt.toISOString(),
        updatedAt: o.updatedAt.toISOString(),
        completedAt: o.completedAt ? o.completedAt.toISOString() : null,
        items: o.items.map((i) => ({
          id: i.id,
          menuItemId: i.menuItemId,
          name: i.name,
          unitPrice: toNum(i.unitPrice),
          quantity: i.quantity,
          modifiersJson: i.modifiersJson,
          note: i.note,
          lineTotal: toNum(i.lineTotal),
          prepMinutes: i.menuItem?.prepMinutes ?? 6,
        })),
      }))
    ),
    customers: customers.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      birthday: c.birthday ? c.birthday.toISOString() : null,
      udhaarDue: toNum(c.udhaarDue),
      stamps: c.stamps,
      totalVisits: c.totalVisits,
      totalSpent: toNum(c.totalSpent),
      notes: c.notes,
      createdAt: c.createdAt.toISOString(),
      ledger: c.ledger.map((l) => ({
        id: l.id,
        customerId: l.customerId,
        type: l.type,
        amount: toNum(l.amount),
        mode: l.mode,
        note: l.note,
        orderId: l.orderId,
        createdAt: l.createdAt.toISOString(),
      })),
    })),
    waiterCalls: waiterCalls.map((w) => ({
      id: w.id,
      tableId: w.tableId,
      table: w.table,
      reason: w.reason,
      note: w.note,
      status: w.status,
      claimedById: w.claimedById,
      claimedByName: w.claimedByName,
      createdAt: w.createdAt.toISOString(),
      resolvedAt: w.resolvedAt ? w.resolvedAt.toISOString() : null,
    })),
    staff: enrichedStaff,
    ratings: ratings.map((r) => ({
      id: r.id,
      orderId: r.orderId,
      customerId: r.customerId,
      tableCode: r.tableCode,
      stars: r.stars,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
    })),
    accounting,
  };
}
