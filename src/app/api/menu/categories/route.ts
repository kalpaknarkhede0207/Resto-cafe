import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

const catSchema = z.object({
  name: z.string().min(1).max(50),
});

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const body = await request.json();
  const parsed = catSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Category name required" }, { status: 400 });
  }
  const max = await prisma.menuCategory.count();
  const category = await prisma.menuCategory.create({
    data: { name: parsed.data.name.trim(), sortOrder: max + 1 },
    include: { items: true },
  });
  liveBus.emit("menu:updated", { categoryId: category.id });
  return NextResponse.json({ category }, { status: 201 });
}
