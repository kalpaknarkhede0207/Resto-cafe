import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

function run(cmd) {
  console.log(`[db-start] $ ${cmd}`);
  execSync(cmd, { stdio: "inherit" });
}

async function needsBaseline() {
  const prisma = new PrismaClient();
  try {
    const tables = await prisma.$queryRaw`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name IN ('RestaurantSettings', '_prisma_migrations')
    `;
    const names = new Set(tables.map((t) => t.table_name));
    if (!names.has("RestaurantSettings")) {
      return false; // Fresh database — run all migrations from scratch
    }
    if (!names.has("_prisma_migrations")) {
      return true; // Existing db-push database with no migration history
    }
    const applied = await prisma.$queryRaw`
      SELECT migration_name FROM "_prisma_migrations" WHERE migration_name = '0001_init' AND finished_at IS NOT NULL
    `;
    return applied.length === 0;
  } catch (err) {
    console.warn("[db-start] Baseline inspection warning:", err?.message || err);
    return false;
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }

  const baseline = await needsBaseline();
  if (baseline) {
    console.log("[db-start] Existing db-push schema detected — baselining 0001_init safely...");
    run("npx prisma migrate resolve --applied 0001_init");
  }

  run("npx prisma migrate deploy");
  run("npx tsx prisma/seed.ts");
}

main().catch((err) => {
  console.error("[db-start] Fatal startup error:", err);
  process.exit(1);
});
