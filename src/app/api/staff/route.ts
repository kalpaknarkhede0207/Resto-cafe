import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashSecret, requireAdmin } from "@/lib/auth";
import { averageSeconds } from "@/lib/split-bill";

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

  const now = new Date();
  const startToday = new Date(now);
  startToday.setHours(0, 0, 0, 0);
  const start7d = new Date(now.getTime() - 7 * 24 * 60 * 60_000);

  const [members, shifts7d, calls7d] = await Promise.all([
    prisma.staffMember.findMany({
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
    }),
    prisma.staffShift.findMany({
      where: {
        OR: [{ clockOutAt: null }, { clockInAt: { gte: start7d } }],
      },
      orderBy: { clockInAt: "desc" },
    }),
    prisma.waiterCall.findMany({
      where: {
        claimedById: { not: null },
        createdAt: { gte: start7d },
      },
      select: {
        claimedById: true,
        createdAt: true,
        acknowledgedAt: true,
        resolvedAt: true,
      },
    }),
  ]);

  const staff = members.map((m) => {
    const mShifts = shifts7d.filter((s) => s.staffId === m.id);
    const active = mShifts.find((s) => !s.clockOutAt) ?? null;

    let msToday = 0;
    let ms7d = 0;
    for (const s of mShifts) {
      const end = s.clockOutAt ? s.clockOutAt.getTime() : now.getTime();
      const dur = Math.max(0, end - s.clockInAt.getTime());
      ms7d += dur;
      if (end > startToday.getTime()) {
        msToday += Math.max(0, end - Math.max(s.clockInAt.getTime(), startToday.getTime()));
      }
    }

    const mCalls = calls7d.filter((c) => c.claimedById === m.id);
    const ackSecs = mCalls.map((c) =>
      c.acknowledgedAt ? (c.acknowledgedAt.getTime() - c.createdAt.getTime()) / 1000 : null
    );
    const resSecs = mCalls.map((c) =>
      c.resolvedAt ? (c.resolvedAt.getTime() - c.createdAt.getTime()) / 1000 : null
    );

    return {
      ...m,
      createdAt: m.createdAt.toISOString(),
      activeShift: active ? { id: active.id, clockInAt: active.clockInAt.toISOString() } : null,
      hoursToday: Number((msToday / 3_600_000).toFixed(2)),
      hours7d: Number((ms7d / 3_600_000).toFixed(2)),
      callsHandled7d: mCalls.length,
      avgAckSeconds: averageSeconds(ackSecs),
      avgResolveSeconds: averageSeconds(resSecs),
    };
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
