import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getStaffSession } from "@/lib/staff-auth";
import { assertSameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

const shiftActionSchema = z.object({
  action: z.enum(["CLOCK_IN", "CLOCK_OUT"]),
  note: z.string().max(160).optional(),
});

export async function GET() {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [activeShift, todayShifts] = await Promise.all([
    prisma.staffShift.findFirst({
      where: { staffId: session.id, clockOutAt: null },
      orderBy: { clockInAt: "desc" },
    }),
    prisma.staffShift.findMany({
      where: { staffId: session.id, clockInAt: { gte: startOfDay } },
      orderBy: { clockInAt: "desc" },
    }),
  ]);

  return NextResponse.json({ activeShift, todayShifts });
}

export async function POST(request: Request) {
  const originErr = assertSameOrigin(request);
  if (originErr) return originErr;

  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = shiftActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid shift action" }, { status: 400 });
  }

  if (parsed.data.action === "CLOCK_IN") {
    const open = await prisma.staffShift.findFirst({
      where: { staffId: session.id, clockOutAt: null },
    });
    if (open) {
      return NextResponse.json({ shift: open, alreadyClockedIn: true });
    }
    const shift = await prisma.staffShift.create({
      data: {
        staffId: session.id,
        note: parsed.data.note?.trim() || null,
      },
    });
    return NextResponse.json({ shift }, { status: 201 });
  }

  const open = await prisma.staffShift.findFirst({
    where: { staffId: session.id, clockOutAt: null },
    orderBy: { clockInAt: "desc" },
  });
  if (!open) {
    return NextResponse.json({ error: "No active shift to clock out from." }, { status: 400 });
  }

  const shift = await prisma.staffShift.update({
    where: { id: open.id },
    data: {
      clockOutAt: new Date(),
      ...(parsed.data.note?.trim() ? { note: parsed.data.note.trim() } : {}),
    },
  });
  return NextResponse.json({ shift });
}
