import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { getTodayKey } from "@/lib/queue";
import { computeDayRegisterTotals, computeExpectedCash } from "@/lib/z-report";
import { toNum } from "@/lib/money";

export const dynamic = "force-dynamic";

const openSchema = z.object({
  openingCash: z.number().min(0).max(1_000_000),
  note: z.string().max(240).optional(),
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const todayKey = getTodayKey();
  const [todaySession, liveTotals, history] = await Promise.all([
    prisma.cashRegisterSession.findUnique({
      where: { restaurantId_dateKey: { restaurantId: "default", dateKey: todayKey } },
    }),
    computeDayRegisterTotals(todayKey),
    prisma.cashRegisterSession.findMany({
      where: { status: "CLOSED" },
      orderBy: { dateKey: "desc" },
      take: 14,
    }),
  ]);

  const active = todaySession
    ? todaySession.status === "CLOSED"
      ? todaySession
      : {
          ...todaySession,
          ...liveTotals,
          openingCash: toNum(todaySession.openingCash),
          expectedCash: computeExpectedCash({
            openingCash: toNum(todaySession.openingCash),
            cashSales: liveTotals.cashSales,
            cashExpenses: liveTotals.cashExpenses,
          }),
        }
    : null;

  return NextResponse.json({
    todayKey,
    session: active,
    liveTotals,
    history,
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = openSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid opening cash amount" }, { status: 400 });
  }

  const todayKey = getTodayKey();
  const existing = await prisma.cashRegisterSession.findUnique({
    where: { restaurantId_dateKey: { restaurantId: "default", dateKey: todayKey } },
  });

  if (existing && existing.status === "CLOSED") {
    return NextResponse.json(
      { error: "Today's register is already closed." },
      { status: 409 }
    );
  }

  const liveTotals = await computeDayRegisterTotals(todayKey);
  const expectedCash = computeExpectedCash({
    openingCash: parsed.data.openingCash,
    cashSales: liveTotals.cashSales,
    cashExpenses: liveTotals.cashExpenses,
  });

  const session = await prisma.cashRegisterSession.upsert({
    where: { restaurantId_dateKey: { restaurantId: "default", dateKey: todayKey } },
    create: {
      restaurantId: "default",
      dateKey: todayKey,
      status: "OPEN",
      openingCash: parsed.data.openingCash,
      expectedCash,
      note: parsed.data.note?.trim() || null,
    },
    update: {
      openingCash: parsed.data.openingCash,
      expectedCash,
      note: parsed.data.note?.trim() || null,
    },
  });

  return NextResponse.json({
    session: {
      ...session,
      ...liveTotals,
      expectedCash,
    },
  });
}
