import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

const createPromoSchema = z.object({
  title: z.string().min(1).max(80),
  kind: z.enum(["DISCOUNT", "STAMP"]).default("DISCOUNT"),
  discountType: z.enum(["PERCENT", "FLAT"]).default("PERCENT"),
  discountValue: z.number().min(0).max(10000),
  minOrderAmount: z.number().min(0).default(0),
  stampTarget: z.number().int().min(2).max(30).nullable().optional(),
  rewardText: z.string().max(120).nullable().optional(),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const promoOffers = await prisma.promoOffer.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ promoOffers });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = createPromoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid offer details" }, { status: 400 });
  }

  const promoOffer = await prisma.promoOffer.create({
    data: {
      title: parsed.data.title.trim(),
      kind: parsed.data.kind,
      discountType: parsed.data.discountType,
      discountValue: parsed.data.discountValue,
      minOrderAmount: parsed.data.minOrderAmount,
      stampTarget: parsed.data.kind === "STAMP" ? parsed.data.stampTarget ?? 10 : null,
      rewardText: parsed.data.rewardText?.trim() || null,
      isActive: parsed.data.isActive,
    },
  });

  liveBus.emit("offer:updated", { id: promoOffer.id, title: promoOffer.title });
  return NextResponse.json({ promoOffer }, { status: 201 });
}
