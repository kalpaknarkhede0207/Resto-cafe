import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

const patchPromoSchema = z.object({
  title: z.string().min(1).max(80).optional(),
  isActive: z.boolean().optional(),
  discountType: z.enum(["PERCENT", "FLAT"]).optional(),
  discountValue: z.number().min(0).max(10000).optional(),
  minOrderAmount: z.number().min(0).optional(),
  stampTarget: z.number().int().min(2).max(30).nullable().optional(),
  rewardText: z.string().max(120).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = patchPromoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  const promoOffer = await prisma.promoOffer.update({
    where: { id },
    data: parsed.data,
  });

  liveBus.emit("offer:updated", { id: promoOffer.id, isActive: promoOffer.isActive });
  return NextResponse.json({ promoOffer });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const { id } = await context.params;
  await prisma.promoOffer.delete({ where: { id } });
  liveBus.emit("offer:updated", { id, deleted: true });
  return NextResponse.json({ ok: true });
}
