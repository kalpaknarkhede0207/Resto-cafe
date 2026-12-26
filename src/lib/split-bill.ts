import { calculateBillTotals } from "./format";

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

/**
 * Splits a bill total evenly across `ways` guests (2–10).
 * Remainder paise is placed on the last share so the sum matches `total` exactly.
 */
export function computeEqualSplitShares(total: number, ways: number): number[] {
  const safeWays = Math.floor(ways);
  if (!Number.isFinite(total) || total < 0) {
    throw new Error("Invalid bill total");
  }
  if (!Number.isInteger(safeWays) || safeWays < 2 || safeWays > 10) {
    throw new Error("Split ways must be between 2 and 10");
  }

  const totalPaise = Math.round(total * 100);
  const basePaise = Math.floor(totalPaise / safeWays);
  const remainderPaise = totalPaise - basePaise * safeWays;

  const shares: number[] = [];
  for (let i = 0; i < safeWays; i++) {
    const paise = i === safeWays - 1 ? basePaise + remainderPaise : basePaise;
    shares.push(paise / 100);
  }
  return shares;
}

export interface SplittableOrderTotals {
  parentTotals: ReturnType<typeof calculateBillTotals>;
  childTotals: ReturnType<typeof calculateBillTotals>;
}

/**
 * Computes recalculated parent & child order totals proportionally preserving discount & GST.
 */
export function computeItemSplitTotals(params: {
  parentOriginalSubtotal: number;
  parentOriginalDiscount: number;
  childSubtotal: number;
  gstEnabled: boolean;
  gstPercent: number;
}): SplittableOrderTotals {
  const origSub = Math.max(0, params.parentOriginalSubtotal);
  const childSub = Math.min(origSub, Math.max(0, params.childSubtotal));
  const remainSub = Math.max(0, round2(origSub - childSub));

  const discountRatio = origSub > 0 ? Math.min(1, Math.max(0, params.parentOriginalDiscount) / origSub) : 0;
  const childDiscount = round2(childSub * discountRatio);
  const parentDiscount = round2(Math.max(0, params.parentOriginalDiscount - childDiscount));

  return {
    parentTotals: calculateBillTotals({
      subtotal: remainSub,
      discountAmt: parentDiscount,
      gstEnabled: params.gstEnabled,
      gstPercent: params.gstPercent,
    }),
    childTotals: calculateBillTotals({
      subtotal: childSub,
      discountAmt: childDiscount,
      gstEnabled: params.gstEnabled,
      gstPercent: params.gstPercent,
    }),
  };
}

export function averageSeconds(values: (number | null | undefined)[]): number | null {
  const valid = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0);
  if (valid.length === 0) return null;
  return Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
}
