import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession } from "@/lib/staff-auth";
import { formatQueueToken } from "@/lib/queue";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Staff dashboard intentionally excludes all financial totals, Udhaar, settings & customer CRM.
  const [settings, waiterCalls, activeOrders, tables, activeShift] = await Promise.all([
    prisma.restaurantSettings.findUnique({
      where: { id: "default" },
      select: { name: true, monogram: true, accentPreset: true },
    }),
    prisma.waiterCall.findMany({
      where: { status: { in: ["OPEN", "ACKNOWLEDGED"] } },
      orderBy: { createdAt: "desc" },
      include: { table: { select: { id: true, code: true, label: true } } },
    }),
    prisma.order.findMany({
      where: { status: { in: ["IN_PROCESS", "QUEUED", "PREPARING", "NEW", "READY"] } },
      orderBy: [{ startedAt: "asc" }, { queuedAt: "asc" }, { createdAt: "asc" }],
      include: {
        table: { select: { id: true, code: true, label: true } },
        items: { select: { id: true, name: true, quantity: true, note: true } },
      },
    }),
    prisma.floorTable.findMany({
      orderBy: { code: "asc" },
      select: { id: true, code: true, label: true, seats: true, status: true },
    }),
    prisma.staffShift.findFirst({
      where: { staffId: session.id, clockOutAt: null },
      orderBy: { clockInAt: "desc" },
      select: { id: true, clockInAt: true },
    }),
  ]);

  return NextResponse.json({
    member: {
      id: session.id,
      name: session.name,
      role: session.role,
      assignedTables: session.assignedTables,
    },
    restaurant: settings ?? { name: "Resto Café", monogram: "RC", accentPreset: "terracotta" },
    waiterCalls: waiterCalls.map((w) => ({
      id: w.id,
      tableId: w.tableId,
      table: w.table,
      reason: w.reason,
      note: w.note,
      status: w.status,
      claimedById: w.claimedById,
      claimedByName: w.claimedByName,
      createdAt: w.createdAt.toISOString(),
    })),
    orders: activeOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      tokenLabel: formatQueueToken(o.queueToken),
      status: o.status,
      table: o.table,
      guestName: o.guestName,
      notes: o.notes,
      items: o.items,
      createdAt: o.createdAt.toISOString(),
    })),
    tables,
    activeShift: activeShift
      ? { id: activeShift.id, clockInAt: activeShift.clockInAt.toISOString() }
      : null,
  });
}
