import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

const createTableSchema = z.object({
  code: z.string().min(1).max(16),
  label: z.string().min(1).max(40),
  zone: z.string().max(40).default("Main Hall"),
  seats: z.number().int().min(1).max(20).default(4),
  shape: z.enum(["rounded", "round", "rect"]).default("rounded"),
  posX: z.number().default(120),
  posY: z.number().default(120),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const tables = await prisma.floorTable.findMany({ orderBy: { code: "asc" } });
  return NextResponse.json({ tables });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createTableSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid table data" }, { status: 400 });
    }
    const table = await prisma.floorTable.create({
      data: {
        ...parsed.data,
        code: parsed.data.code.trim().toUpperCase(),
      },
    });
    liveBus.emit("table:updated", { id: table.id });
    return NextResponse.json({ table }, { status: 201 });
  } catch (err) {
    console.error("Create table error:", err);
    return NextResponse.json({ error: "Table code may already exist" }, { status: 409 });
  }
}
