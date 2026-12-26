import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashSecret, requireAdmin } from "@/lib/auth";

const patchStaffSchema = z.object({
  name: z.string().min(1).max(60).optional(),
  phone: z.string().max(20).nullable().optional(),
  role: z.enum(["WAITER", "KITCHEN", "MANAGER"]).optional(),
  assignedTables: z.string().max(120).optional(),
  isActive: z.boolean().optional(),
  newPin: z.string().regex(/^\d{4}$/).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = patchStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid staff update" }, { status: 400 });
  }

  const { newPin, ...rest } = parsed.data;
  const data: Record<string, unknown> = { ...rest };
  if (rest.assignedTables !== undefined) {
    data.assignedTables = rest.assignedTables.trim().toUpperCase() || "ALL";
  }
  if (newPin) {
    data.pinHash = hashSecret(newPin);
  }

  const staff = await prisma.staffMember.update({
    where: { id },
    data,
    select: {
      id: true,
      name: true,
      phone: true,
      role: true,
      assignedTables: true,
      isActive: true,
      createdAt: true,
    },
  });
  return NextResponse.json({ staff });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;
  const { id } = await context.params;
  await prisma.staffMember.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
