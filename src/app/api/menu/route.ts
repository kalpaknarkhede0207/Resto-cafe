import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

const createItemSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().min(1).max(80),
  description: z.string().max(240).optional(),
  price: z.number().min(0),
  isVeg: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
  prepMinutes: z.number().int().min(1).max(120).default(10),
  imageUrl: z.string().max(300000).nullable().optional(),
  modifiersJson: z.string().optional().default("[]"),
  trackInventory: z.boolean().optional().default(false),
  stockQty: z.number().int().min(0).max(100000).nullable().optional(),
  lowStockThreshold: z.number().int().min(0).max(10000).optional().default(5),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const categories = await prisma.menuCategory.findMany({
    orderBy: { sortOrder: "asc" },
    include: { items: { orderBy: { name: "asc" } } },
  });
  return NextResponse.json({ categories });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = createItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid menu item" }, { status: 400 });
  }

  const item = await prisma.menuItem.create({
    data: {
      ...parsed.data,
      description: parsed.data.description || null,
    },
  });
  liveBus.emit("menu:updated", { id: item.id });
  return NextResponse.json({ item }, { status: 201 });
}
