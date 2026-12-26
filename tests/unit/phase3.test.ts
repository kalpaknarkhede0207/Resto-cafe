import { describe, expect, it } from "vitest";
import { toNum } from "../../src/lib/money";
import { extFromContentType, validateImageMimeAndSize } from "../../src/lib/storage";
import { slugifyOutletName } from "../../src/lib/tenant";
import { RedisRateLimiter } from "../../src/lib/rate-limit";

describe("Phase 3 scale, storage & SaaS helpers", () => {
  it("converts Decimal-like objects, strings, and numbers safely via toNum", () => {
    expect(toNum({ toString: () => "333.335" })).toBe(333.34);
    expect(toNum("149.50")).toBe(149.5);
    expect(toNum(100)).toBe(100);
    expect(toNum(null)).toBe(0);
    expect(toNum(undefined)).toBe(0);
  });

  it("validates dish image uploads for Cloudflare R2", () => {
    expect(validateImageMimeAndSize("image/jpeg", 250_000)).toBeNull();
    expect(validateImageMimeAndSize("image/png", 1024)).toBeNull();
    expect(validateImageMimeAndSize("image/webp", 5000)).toBeNull();
    expect(validateImageMimeAndSize("image/svg+xml", 1000)).toMatch(/JPEG/);
    expect(validateImageMimeAndSize("image/jpeg", 6 * 1024 * 1024)).toMatch(/5 MB/);
    expect(extFromContentType("image/webp")).toBe("webp");
    expect(extFromContentType("image/png")).toBe("png");
    expect(extFromContentType("image/jpeg")).toBe("jpg");
  });

  it("slugifies outlet names cleanly", () => {
    expect(slugifyOutletName("Bandra West Café!")).toBe("bandra-west-caf");
    expect(slugifyOutletName("   ")).toBe("outlet");
  });

  it("RedisRateLimiter falls back gracefully to in-memory when REDIS_URL is unset", async () => {
    const limiter = new RedisRateLimiter();
    const rule = { id: "vitest_rl", limit: 2, windowMs: 1000 };
    expect((await limiter.check("u1", rule)).allowed).toBe(true);
    expect((await limiter.check("u1", rule)).allowed).toBe(true);
    expect((await limiter.check("u1", rule)).allowed).toBe(false);
  });
});
