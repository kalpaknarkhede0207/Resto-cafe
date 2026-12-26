import { prisma } from "./prisma";
import { getTodayKey } from "./queue";
import { toNum } from "./money";

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export function computeExpectedCash(params: {
  openingCash: number;
  cashSales: number;
  cashExpenses: number;
}): number {
  return round2(params.openingCash + params.cashSales - params.cashExpenses);
}

export function computeCashVariance(params: {
  closingCashActual: number | null;
  expectedCash: number;
}): number | null {
  if (params.closingCashActual === null || !Number.isFinite(params.closingCashActual)) {
    return null;
  }
  return round2(params.closingCashActual - params.expectedCash);
}

export interface DayRegisterMetrics {
  dateKey: string;
  cashSales: number;
  upiSales: number;
  udhaarAdded: number;
  cashExpenses: number;
  totalOrders: number;
  totalRevenue: number;
  totalTax: number;
  totalDiscount: number;
}

/**
 * Computes day-level register sales & cash expense totals in IST (matching getTodayKey).
 */
export async function computeDayRegisterTotals(dateKey?: string): Promise<DayRegisterMetrics> {
  const key = dateKey ?? getTodayKey();
  const [y, m, d] = key.split("-").map(Number);
  // IST is UTC+05:30; start of day IST = previous day 18:30 UTC
  const startUtc = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 0, 0, 0) - 330 * 60_000);
  const endUtc = new Date(startUtc.getTime() + 24 * 60 * 60_000);

  const [orders, expenses] = await Promise.all([
    prisma.order.findMany({
      where: {
        status: { notIn: ["CANCELLED", "AWAITING_PAYMENT"] },
        createdAt: { gte: startUtc, lt: endUtc },
      },
      select: {
        cashPaid: true,
        upiPaid: true,
        udhaarAdded: true,
        total: true,
        taxAmt: true,
        discountAmt: true,
      },
    }),
    prisma.expense.findMany({
      where: {
        mode: "CASH",
        incurredAt: { gte: startUtc, lt: endUtc },
      },
      select: { amount: true },
    }),
  ]);

  let cashSales = 0;
  let upiSales = 0;
  let udhaarAdded = 0;
  let totalRevenue = 0;
  let totalTax = 0;
  let totalDiscount = 0;

  for (const o of orders) {
    cashSales += toNum(o.cashPaid);
    upiSales += toNum(o.upiPaid);
    udhaarAdded += toNum(o.udhaarAdded);
    totalRevenue += toNum(o.total);
    totalTax += toNum(o.taxAmt);
    totalDiscount += toNum(o.discountAmt);
  }

  const cashExpenses = expenses.reduce((s, e) => s + toNum(e.amount), 0);

  return {
    dateKey: key,
    cashSales: round2(cashSales),
    upiSales: round2(upiSales),
    udhaarAdded: round2(udhaarAdded),
    cashExpenses: round2(cashExpenses),
    totalOrders: orders.length,
    totalRevenue: round2(totalRevenue),
    totalTax: round2(totalTax),
    totalDiscount: round2(totalDiscount),
  };
}
