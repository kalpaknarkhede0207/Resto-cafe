-- Phase 1 Hardening: atomic DailyCounter table + uniqueness & query indexes (non-destructive)

CREATE TABLE IF NOT EXISTS "DailyCounter" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "scope" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyCounter_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DailyCounter_restaurantId_scope_dateKey_key"
ON "DailyCounter"("restaurantId", "scope", "dateKey");

-- De-duplicate any historical queue token collisions defensively before creating unique index
WITH ranked AS (
    SELECT "id",
           ROW_NUMBER() OVER (PARTITION BY "restaurantId", "queueDate", "queueToken" ORDER BY "createdAt" ASC) AS rn
    FROM "Order"
    WHERE "queueToken" IS NOT NULL AND "queueDate" IS NOT NULL
)
UPDATE "Order"
SET "queueToken" = NULL
WHERE "id" IN (SELECT "id" FROM ranked WHERE rn > 1);

CREATE UNIQUE INDEX IF NOT EXISTS "Order_restaurantId_queueDate_queueToken_key"
ON "Order"("restaurantId", "queueDate", "queueToken");

CREATE INDEX IF NOT EXISTS "Order_restaurantId_status_queuedAt_idx"
ON "Order"("restaurantId", "status", "queuedAt");

CREATE INDEX IF NOT EXISTS "Order_queueDate_queueToken_idx"
ON "Order"("queueDate", "queueToken");

CREATE INDEX IF NOT EXISTS "Order_tableId_status_idx"
ON "Order"("tableId", "status");

CREATE INDEX IF NOT EXISTS "Order_createdAt_idx"
ON "Order"("createdAt");

CREATE INDEX IF NOT EXISTS "WaiterCall_status_createdAt_idx"
ON "WaiterCall"("status", "createdAt");

CREATE INDEX IF NOT EXISTS "Rating_createdAt_idx"
ON "Rating"("createdAt");

CREATE INDEX IF NOT EXISTS "Expense_incurredAt_idx"
ON "Expense"("incurredAt");
