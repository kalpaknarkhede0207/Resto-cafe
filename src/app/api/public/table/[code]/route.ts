import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const normalized = decodeURIComponent(code).trim().toUpperCase();

    const [table, settings, offer, promoOffers, categories] = await Promise.all([
      prisma.floorTable.findFirst({ where: { code: normalized } }),
      prisma.restaurantSettings.findUnique({ where: { id: "default" } }),
      prisma.offerConfig.findUnique({ where: { id: "default" } }),
      prisma.promoOffer.findMany({ where: { isActive: true }, orderBy: { createdAt: "desc" } }),
      prisma.menuCategory.findMany({
        orderBy: { sortOrder: "asc" },
        include: {
          items: {
            where: { isAvailable: true },
            orderBy: { name: "asc" },
          },
        },
      }),
    ]);

    if (!table || !settings) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    const activeOrders = await prisma.order.findMany({
      where: {
        tableId: table.id,
        status: { in: ["AWAITING_PAYMENT", "QUEUED", "IN_PROCESS", "NEW", "PREPARING", "READY"] },
      },
      orderBy: { createdAt: "desc" },
      include: { items: true },
    });

    return NextResponse.json({
      table: {
        id: table.id,
        code: table.code,
        label: table.label,
        seats: table.seats,
        zone: table.zone,
        status: table.status,
      },
      restaurant: {
        name: settings.name,
        tagline: settings.tagline,
        monogram: settings.monogram,
        logoUrl: settings.logoUrl,
        accentPreset: settings.accentPreset,
        currencySymbol: settings.currencySymbol,
        locale: settings.locale,
        gstEnabled: settings.gstEnabled,
        gstPercent: settings.gstPercent,
        googleReviewEnabled: settings.googleReviewEnabled,
        googleReviewUrl: settings.googleReviewUrl,
        googleReviewMinStars: settings.googleReviewMinStars,
      },
      offer: offer
        ? {
            isActive: offer.isActive,
            title: offer.title,
            discountType: offer.discountType,
            discountValue: offer.discountValue,
            minOrderAmount: offer.minOrderAmount,
            stampEnabled: offer.stampEnabled,
            stampTarget: offer.stampTarget,
            stampMinBill: offer.stampMinBill,
            stampRewardPercent: offer.stampRewardPercent,
            stampMaxDiscount: offer.stampMaxDiscount,
            stampRewardText: offer.stampRewardText,
          }
        : null,
      promoOffers: promoOffers.map((p) => ({
        id: p.id,
        title: p.title,
        kind: p.kind,
        discountType: p.discountType,
        discountValue: p.discountValue,
        minOrderAmount: p.minOrderAmount,
        stampTarget: p.stampTarget,
        rewardText: p.rewardText,
        isActive: p.isActive,
      })),
      categories,
      activeOrders,
    }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("Public table error:", err);
    return NextResponse.json({ error: "Failed to load table menu" }, { status: 500 });
  }
}
