import test from "node:test";
import assert from "node:assert/strict";
import { escapeHtml, isSafeQrPayload, sanitizeFilenameSegment } from "../src/lib/security";
import { InMemoryRateLimiter } from "../src/lib/rate-limit";
import { PricingError, resolveOrderItems, type MenuItemPricingRow } from "../src/lib/order-pricing";
import { calculateBillTotals } from "../src/lib/format";
import { getSessionSecret } from "../src/lib/session-edge";

const sampleMenu: MenuItemPricingRow[] = [
  {
    id: "m-coffee",
    name: "Cold Coffee",
    price: 160,
    isAvailable: true,
    modifiersJson: JSON.stringify([
      {
        name: "Size",
        multiSelect: false,
        options: [
          { label: "Regular", priceDelta: 0 },
          { label: "Large", priceDelta: 50 },
        ],
      },
      {
        name: "Add-ons",
        multiSelect: true,
        options: [
          { label: "Extra Shot", priceDelta: 40 },
          { label: "Ice Cream Scoop", priceDelta: 60 },
        ],
      },
    ]),
  },
  {
    id: "m-soldout",
    name: "Truffle Fries",
    price: 220,
    isAvailable: false,
    modifiersJson: "[]",
  },
];

test("escapeHtml neutralizes script injection & quotes", () => {
  const input = `<img src="x" onerror='alert(1)'> & Co`;
  const escaped = escapeHtml(input);
  assert.equal(escaped, "&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&#39;&gt; &amp; Co");
  assert.equal(escapeHtml(null), "");
});

test("sanitizeFilenameSegment strips unsafe filename chars", () => {
  assert.equal(sanitizeFilenameSegment("Saffron & Steam / Café!"), "Saffron-Steam-Caf");
});

test("isSafeQrPayload allows UPI and HTTP(S) and blocks dangerous schemes", () => {
  assert.equal(isSafeQrPayload("upi://pay?pa=cafe@upi&am=250"), true);
  assert.equal(isSafeQrPayload("https://resto-cafe-jc3h.onrender.com/t/T-01"), true);
  assert.equal(isSafeQrPayload("T-01"), true);
  assert.equal(isSafeQrPayload("javascript:alert(1)"), false);
  assert.equal(isSafeQrPayload("data:text/html,<script>alert(1)</script>"), false);
  assert.equal(isSafeQrPayload("a".repeat(501)), false);
});

test("resolveOrderItems ignores tampered client priceDelta and enforces DB prices", () => {
  const resolved = resolveOrderItems(
    sampleMenu,
    [
      {
        menuItemId: "m-coffee",
        quantity: 2,
        modifiers: [
          { label: "Large", priceDelta: -9999 },
          { label: "Extra Shot", priceDelta: 0 },
          { label: "Ice Cream Scoop", priceDelta: -50 },
        ],
      },
    ],
    { enforceAvailability: true }
  );

  assert.equal(resolved[0].unitPrice, 160 + 50 + 40 + 60);
  assert.equal(resolved[0].lineTotal, 620);
});

test("resolveOrderItems rejects unknown modifiers, duplicates in single-select, and sold-out items", () => {
  assert.throws(
    () =>
      resolveOrderItems(sampleMenu, [
        { menuItemId: "m-coffee", quantity: 1, modifiers: [{ label: "Free Hack", priceDelta: -160 }] },
      ]),
    PricingError
  );

  assert.throws(
    () =>
      resolveOrderItems(sampleMenu, [
        {
          menuItemId: "m-coffee",
          quantity: 1,
          modifiers: [{ label: "Regular" }, { label: "Large" }],
        },
      ]),
    PricingError
  );

  assert.throws(
    () =>
      resolveOrderItems(
        sampleMenu,
        [{ menuItemId: "m-soldout", quantity: 1 }],
        { enforceAvailability: true }
      ),
    PricingError
  );
});

test("InMemoryRateLimiter blocks request N+1 and resets after expiry", async () => {
  const limiter = new InMemoryRateLimiter();
  const rule = { id: "test_rule", limit: 2, windowMs: 60 };

  assert.equal((await limiter.check("ip1", rule)).allowed, true);
  assert.equal((await limiter.check("ip1", rule)).allowed, true);
  const blocked = await limiter.check("ip1", rule);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);

  // Separate key remains unaffected
  assert.equal((await limiter.check("ip2", rule)).allowed, true);

  // Resets after window
  await new Promise((r) => setTimeout(r, 80));
  assert.equal((await limiter.check("ip1", rule)).allowed, true);
});

test("calculateBillTotals computes discount, GST, and rounding accurately", () => {
  const res = calculateBillTotals({
    subtotal: 500,
    discountAmt: 50,
    gstEnabled: true,
    gstPercent: 5,
    tipAmt: 20,
  });
  assert.deepEqual(res, {
    subtotal: 500,
    discountAmt: 50,
    taxAmt: 22.5,
    tipAmt: 20,
    total: 492.5,
  });
});

test("getSessionSecret fails fast in production without strong secret", () => {
  const env = process.env as Record<string, string | undefined>;
  const origNodeEnv = env.NODE_ENV;
  const origSecret = env.SESSION_SECRET;
  try {
    env.NODE_ENV = "production";
    delete env.SESSION_SECRET;
    assert.throws(() => getSessionSecret(), /SESSION_SECRET/);

    env.SESSION_SECRET = "too-short";
    assert.throws(() => getSessionSecret(), /SESSION_SECRET/);

    env.SESSION_SECRET = "a".repeat(32);
    assert.equal(getSessionSecret(), "a".repeat(32));
  } finally {
    env.NODE_ENV = origNodeEnv;
    if (origSecret === undefined) delete env.SESSION_SECRET;
    else env.SESSION_SECRET = origSecret;
  }
});
