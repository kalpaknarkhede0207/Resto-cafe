import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

const patchItemSchema = z.object({
  categoryId: z.string().optional(),
  name: z.string().min(1).max(80).optional(),
  description: z.string().max(240).nullable().optional(),
  price: z.number().min(0).optional(),
  isVeg: z.boolean().optional(),
  isAvailable: z.boolean().optional(),
  prepMinutes: z.number().int().min(1).max(120).optional(),
  imageUrl: z.string().max(300000).nullable().optional(),
  modifiersJson: z.string().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const body = await request.json();
  const parsed = patchItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid menu update" }, { status: 400 });
  }
  const item = await prisma.menuItem.update({ where: { id }, data: parsed.data });
  liveBus.emit("menu:updated", { id: item.id });
  return NextResponse.json({ item });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const { id } = await context.params;
  await prisma.menuItem.delete({ where: { id } });
  liveBus.emit("menu:updated", { id, deleted: true });
  return NextResponse.json({ ok: true });
}
