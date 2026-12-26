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
  trackInventory: z.boolean().optional(),
  stockQty: z.number().int().min(0).max(100000).nullable().optional(),
  lowStockThreshold: z.number().int().min(0).max(10000).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const body = await request.json();
  const parsed = patchItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid menu update" }, { status: 400 });
  }

  const item = await prisma.$transaction(async (tx) => {
    const existing = await tx.menuItem.findUnique({ where: { id } });
    if (!existing) return null;

    const data: Record<string, unknown> = { ...parsed.data };
    const nextTrack = parsed.data.trackInventory ?? existing.trackInventory;
    const nextQty = parsed.data.stockQty !== undefined ? parsed.data.stockQty : existing.stockQty;

    if (nextTrack && nextQty !== null) {
      if (nextQty === 0 && parsed.data.isAvailable === undefined) {
        data.isAvailable = false;
      } else if (
        nextQty > 0 &&
        (existing.stockQty === 0 || existing.stockQty === null) &&
        !existing.isAvailable &&
        parsed.data.isAvailable === undefined
      ) {
        data.isAvailable = true;
      }
    }

    const updated = await tx.menuItem.update({ where: { id }, data });

    if (parsed.data.stockQty !== undefined && parsed.data.stockQty !== null) {
      const prev = existing.stockQty ?? 0;
      const diff = parsed.data.stockQty - prev;
      if (diff !== 0) {
        await tx.inventoryLog.create({
          data: {
            menuItemId: id,
            delta: diff,
            reason: diff > 0 ? "RESTOCK" : "ADJUST",
            stockAfter: parsed.data.stockQty,
          },
        });
      }
    }

    return updated;
  });

  if (!item) {
    return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
  }

  liveBus.emit("menu:updated", { id: item.id });
  return NextResponse.json({ item });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;
  const { id } = await context.params;
  await prisma.menuItem.delete({ where: { id } });
  liveBus.emit("menu:updated", { id, deleted: true });
  return NextResponse.json({ ok: true });
}
