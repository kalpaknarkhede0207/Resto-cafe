import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

const offerSchema = z.object({
  isActive: z.boolean().optional(),
  title: z.string().min(1).max(80).optional(),
  discountType: z.enum(["PERCENT", "FLAT"]).optional(),
  discountValue: z.number().min(0).max(10000).optional(),
  minOrderAmount: z.number().min(0).optional(),
  stampEnabled: z.boolean().optional(),
  stampTarget: z.number().int().min(2).max(30).optional(),
  stampMinBill: z.number().min(0).optional(),
  stampRewardPercent: z.number().min(5).max(100).optional(),
  stampMaxDiscount: z.number().min(0).max(5000).optional(),
  stampRewardText: z.string().min(1).max(100).optional(),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const offer = await prisma.offerConfig.findUnique({ where: { id: "default" } });
  return NextResponse.json({ offer });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = offerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid offer configuration" }, { status: 400 });
  }

  const offer = await prisma.offerConfig.upsert({
    where: { id: "default" },
    update: parsed.data,
    create: {
      id: "default",
      isActive: parsed.data.isActive ?? true,
      title: parsed.data.title ?? "10% Off Table QR Orders",
      discountType: parsed.data.discountType ?? "PERCENT",
      discountValue: parsed.data.discountValue ?? 10,
      minOrderAmount: parsed.data.minOrderAmount ?? 299,
      stampEnabled: parsed.data.stampEnabled ?? true,
      stampTarget: parsed.data.stampTarget ?? 10,
      stampMinBill: parsed.data.stampMinBill ?? 0,
      stampRewardPercent: parsed.data.stampRewardPercent ?? 50,
      stampMaxDiscount: parsed.data.stampMaxDiscount ?? 500,
      stampRewardText: parsed.data.stampRewardText ?? "Up to 50% Off Your Order!",
    },
  });

  liveBus.emit("offer:updated", { isActive: offer.isActive, title: offer.title });
  return NextResponse.json({ offer });
}
