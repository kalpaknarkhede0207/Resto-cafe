import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

const restockSchema = z.object({
  menuItemId: z.string().min(1),
  delta: z.number().int().min(-500).max(5000),
  note: z.string().max(160).optional(),
});

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = restockSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid restock input" }, { status: 400 });
  }

  const item = await prisma.$transaction(async (tx) => {
    const existing = await tx.menuItem.findUnique({ where: { id: parsed.data.menuItemId } });
    if (!existing) return null;

    const currentQty = existing.stockQty ?? 0;
    const nextQty = Math.max(0, currentQty + parsed.data.delta);
    const shouldRestore = nextQty > 0 && currentQty === 0 && !existing.isAvailable;
    const shouldHide = nextQty === 0;

    const updated = await tx.menuItem.update({
      where: { id: existing.id },
      data: {
        trackInventory: true,
        stockQty: nextQty,
        ...(shouldRestore ? { isAvailable: true } : {}),
        ...(shouldHide ? { isAvailable: false } : {}),
      },
    });

    await tx.inventoryLog.create({
      data: {
        menuItemId: existing.id,
        delta: nextQty - currentQty,
        reason: parsed.data.delta >= 0 ? "RESTOCK" : "ADJUST",
        stockAfter: nextQty,
        note: parsed.data.note?.trim() || null,
      },
    });

    return updated;
  });

  if (!item) {
    return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
  }

  liveBus.emit("menu:updated", { id: item.id, stockQty: item.stockQty });
  return NextResponse.json({ item });
}
