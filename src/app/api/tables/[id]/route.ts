import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { liveBus } from "@/lib/events";

const patchTableSchema = z.object({
  label: z.string().min(1).max(40).optional(),
  zone: z.string().max(40).optional(),
  seats: z.number().int().min(1).max(20).optional(),
  shape: z.enum(["rounded", "round", "rect"]).optional(),
  posX: z.number().optional(),
  posY: z.number().optional(),
  status: z.enum(["EMPTY", "SEATED", "ORDERING", "BILL_REQUESTED"]).optional(),
  assignedTo: z.string().max(40).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = patchTableSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid table update" }, { status: 400 });
  }

  const table = await prisma.floorTable.update({
    where: { id },
    data: parsed.data,
  });
  liveBus.emit("table:updated", { id: table.id, status: table.status });
  return NextResponse.json({ table });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const { id } = await context.params;
  await prisma.floorTable.delete({ where: { id } });
  liveBus.emit("table:updated", { id, deleted: true });
  return NextResponse.json({ ok: true });
}
