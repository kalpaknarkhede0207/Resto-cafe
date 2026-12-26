import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashSecret, requireAdmin } from "@/lib/auth";

const createStaffSchema = z.object({
  name: z.string().min(1).max(60),
  phone: z.string().max(20).optional().nullable(),
  role: z.enum(["WAITER", "KITCHEN", "MANAGER"]).default("WAITER"),
  pin: z.string().regex(/^\d{4}$/, "PIN must be 4 digits"),
  assignedTables: z.string().max(120).default("ALL"),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const staff = await prisma.staffMember.findMany({
    orderBy: { createdAt: "asc" },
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

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = createStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter name and a 4-digit PIN" }, { status: 400 });
  }

  const member = await prisma.staffMember.create({
    data: {
      name: parsed.data.name.trim(),
      phone: parsed.data.phone?.trim() || null,
      role: parsed.data.role,
      pinHash: hashSecret(parsed.data.pin),
      assignedTables: parsed.data.assignedTables.trim().toUpperCase() || "ALL",
      isActive: true,
    },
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

  return NextResponse.json({ staff: member }, { status: 201 });
}
