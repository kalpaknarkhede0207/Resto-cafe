import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isRedisEnabled } from "@/lib/redis";
import { isR2Configured } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - started;

    return NextResponse.json({
      ok: true,
      db: "connected",
      dbLatencyMs,
      redis: isRedisEnabled() ? "enabled" : "fallback-memory",
      storage: isR2Configured() ? "r2" : "inline-fallback",
      sentry: process.env.SENTRY_DSN ? "enabled" : "disabled",
      uptimeSec: Math.floor(process.uptime()),
      at: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Health check error:", err);
    return NextResponse.json(
      {
        ok: false,
        db: "error",
        redis: isRedisEnabled() ? "enabled" : "fallback-memory",
        storage: isR2Configured() ? "r2" : "inline-fallback",
        sentry: process.env.SENTRY_DSN ? "enabled" : "disabled",
        at: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
