import test from "node:test";
import assert from "node:assert/strict";
import { averageSeconds, computeEqualSplitShares, computeItemSplitTotals } from "../src/lib/split-bill";
import { computeCashVariance, computeExpectedCash } from "../src/lib/z-report";

test("computeEqualSplitShares handles rounding remainder exactly", () => {
  const threeWay = computeEqualSplitShares(100, 3);
  assert.deepEqual(threeWay, [33.33, 33.33, 33.34]);
  assert.equal(Math.round(threeWay.reduce((a, b) => a + b, 0) * 100), 10000);

  const twoWay = computeEqualSplitShares(250, 2);
  assert.deepEqual(twoWay, [125, 125]);

  assert.throws(() => computeEqualSplitShares(100, 1));
  assert.throws(() => computeEqualSplitShares(100, 11));
});

test("computeItemSplitTotals preserves discount & GST proportionally", () => {
  const { parentTotals, childTotals } = computeItemSplitTotals({
    parentOriginalSubtotal: 1000,
    parentOriginalDiscount: 100,
    childSubtotal: 400,
    gstEnabled: true,
    gstPercent: 5,
  });

  assert.equal(parentTotals.subtotal, 600);
  assert.equal(parentTotals.discountAmt, 60);
  assert.equal(parentTotals.taxAmt, 27);
  assert.equal(parentTotals.total, 567);

  assert.equal(childTotals.subtotal, 400);
  assert.equal(childTotals.discountAmt, 40);
  assert.equal(childTotals.taxAmt, 18);
  assert.equal(childTotals.total, 378);
});

test("Z-Report cash drawer expected & variance math", () => {
  const expected = computeExpectedCash({
    openingCash: 2000,
    cashSales: 3450.5,
    cashExpenses: 600.25,
  });
  assert.equal(expected, 4850.25);
  assert.equal(computeCashVariance({ closingCashActual: 4850.25, expectedCash: expected }), 0);
  assert.equal(computeCashVariance({ closingCashActual: 4900.25, expectedCash: expected }), 50);
  assert.equal(computeCashVariance({ closingCashActual: 4800.25, expectedCash: expected }), -50);
  assert.equal(computeCashVariance({ closingCashActual: null, expectedCash: expected }), null);
});

test("averageSeconds ignores null/invalid entries", () => {
  assert.equal(averageSeconds([30, null, 60, undefined, 90]), 60);
  assert.equal(averageSeconds([null, undefined]), null);
});
