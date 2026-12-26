import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { getTodayKey } from "@/lib/queue";
import {
  computeCashVariance,
  computeDayRegisterTotals,
  computeExpectedCash,
} from "@/lib/z-report";
import { toNum } from "@/lib/money";

const closeSchema = z.object({
  closingCashActual: z.number().min(0).max(10_000_000),
  note: z.string().max(300).optional(),
});

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = closeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter counted closing cash amount" }, { status: 400 });
  }

  const todayKey = getTodayKey();
  const existing = await prisma.cashRegisterSession.findUnique({
    where: { restaurantId_dateKey: { restaurantId: "default", dateKey: todayKey } },
  });

  if (!existing) {
    return NextResponse.json({ error: "Open today's cash register first." }, { status: 400 });
  }
  if (existing.status === "CLOSED") {
    return NextResponse.json({ error: "Today's register is already closed." }, { status: 409 });
  }

  const liveTotals = await computeDayRegisterTotals(todayKey);
  const expectedCash = computeExpectedCash({
    openingCash: toNum(existing.openingCash),
    cashSales: liveTotals.cashSales,
    cashExpenses: liveTotals.cashExpenses,
  });
  const variance = computeCashVariance({
    closingCashActual: parsed.data.closingCashActual,
    expectedCash,
  });

  const closed = await prisma.cashRegisterSession.update({
    where: { id: existing.id },
    data: {
      status: "CLOSED",
      closingCashActual: parsed.data.closingCashActual,
      expectedCash,
      variance,
      cashSales: liveTotals.cashSales,
      upiSales: liveTotals.upiSales,
      udhaarAdded: liveTotals.udhaarAdded,
      cashExpenses: liveTotals.cashExpenses,
      totalOrders: liveTotals.totalOrders,
      totalRevenue: liveTotals.totalRevenue,
      totalTax: liveTotals.totalTax,
      totalDiscount: liveTotals.totalDiscount,
      note: parsed.data.note?.trim() || existing.note || null,
      closedAt: new Date(),
    },
  });

  return NextResponse.json({ session: closed });
}
