import { NextResponse } from "next/server";
import { getClientIp } from "./security";
import { getRedisClient, isRedisEnabled } from "./redis";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export interface RateLimitRule {
  id: string;
  limit: number;
  windowMs: number;
}

export interface RateLimiter {
  check(key: string, rule: RateLimitRule): Promise<RateLimitResult>;
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 10_000;

export class InMemoryRateLimiter implements RateLimiter {
  private buckets = new Map<string, BucketEntry>();
  private lastPruneAt = 0;

  private prune(now: number) {
    if (now - this.lastPruneAt < 60_000 && this.buckets.size < MAX_BUCKETS) return;
    this.lastPruneAt = now;
    for (const [k, entry] of this.buckets) {
      if (entry.resetAt <= now) {
        this.buckets.delete(k);
      }
    }
    // Hard cap protection if flooded with unique keys
    while (this.buckets.size >= MAX_BUCKETS) {
      const oldestKey = this.buckets.keys().next().value;
      if (!oldestKey) break;
      this.buckets.delete(oldestKey);
    }
  }

  async check(key: string, rule: RateLimitRule): Promise<RateLimitResult> {
    const now = Date.now();
    this.prune(now);

    const bucketKey = `${rule.id}:${key}`;
    const current = this.buckets.get(bucketKey);

    if (!current || current.resetAt <= now) {
      this.buckets.set(bucketKey, { count: 1, resetAt: now + rule.windowMs });
      return {
        allowed: true,
        remaining: Math.max(0, rule.limit - 1),
        retryAfterSec: 0,
      };
    }

    if (current.count >= rule.limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
      };
    }

    current.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, rule.limit - current.count),
      retryAfterSec: 0,
    };
  }
}

export class RedisRateLimiter implements RateLimiter {
  private fallback = new InMemoryRateLimiter();

  async check(key: string, rule: RateLimitRule): Promise<RateLimitResult> {
    const redis = getRedisClient();
    if (!redis) return this.fallback.check(key, rule);

    const redisKey = `rl:${rule.id}:${key}`;
    try {
      const count = await redis.incr(redisKey);
      if (count === 1) {
        await redis.pexpire(redisKey, rule.windowMs);
      }
      if (count > rule.limit) {
        const ttlMs = await redis.pttl(redisKey);
        return {
          allowed: false,
          remaining: 0,
          retryAfterSec: Math.max(1, Math.ceil((ttlMs > 0 ? ttlMs : rule.windowMs) / 1000)),
        };
      }
      return {
        allowed: true,
        remaining: Math.max(0, rule.limit - count),
        retryAfterSec: 0,
      };
    } catch {
      return this.fallback.check(key, rule);
    }
  }
}

const globalForRateLimiter = globalThis as unknown as {
  rosRateLimiter?: RateLimiter;
  rosRateLimiterMode?: "redis" | "memory";
};

/**
 * Automatically uses Redis when REDIS_URL is set, with graceful fallback to in-memory.
 */
export function getRateLimiter(): RateLimiter {
  const desiredMode = isRedisEnabled() ? "redis" : "memory";
  if (!globalForRateLimiter.rosRateLimiter || globalForRateLimiter.rosRateLimiterMode !== desiredMode) {
    globalForRateLimiter.rosRateLimiter =
      desiredMode === "redis" ? new RedisRateLimiter() : new InMemoryRateLimiter();
    globalForRateLimiter.rosRateLimiterMode = desiredMode;
  }
  return globalForRateLimiter.rosRateLimiter;
}

export const ADMIN_LOGIN_RULE: RateLimitRule = {
  id: "admin_login",
  limit: 5,
  windowMs: 15 * 60_000,
};

export const STAFF_LOGIN_RULE: RateLimitRule = {
  id: "staff_login",
  limit: 8,
  windowMs: 15 * 60_000,
};

export const PUBLIC_ORDER_RULE: RateLimitRule = {
  id: "public_order",
  limit: 12,
  windowMs: 5 * 60_000,
};

export const PUBLIC_WAITER_CALL_RULE: RateLimitRule = {
  id: "public_waiter_call",
  limit: 5,
  windowMs: 2 * 60_000,
};

export const PUBLIC_RATING_RULE: RateLimitRule = {
  id: "public_rating",
  limit: 6,
  windowMs: 10 * 60_000,
};

export const PUBLIC_CUSTOMER_LOOKUP_RULE: RateLimitRule = {
  id: "public_customer_lookup",
  limit: 15,
  windowMs: 5 * 60_000,
};

export const PUBLIC_QR_RULE: RateLimitRule = {
  id: "public_qr",
  limit: 60,
  windowMs: 60_000,
};

export async function enforceRateLimit(
  request: Request,
  rule: RateLimitRule,
  extraKey?: string
): Promise<NextResponse | null> {
  const ip = getClientIp(request);
  const key = extraKey ? `${ip}:${extraKey.toLowerCase()}` : ip;
  const result = await getRateLimiter().check(key, rule);
  if (result.allowed) return null;

  return NextResponse.json(
    {
      error: `Too many requests. Please wait ${result.retryAfterSec}s and try again.`,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSec),
      },
    }
  );
}
