-- Phase 2 Operations: CashRegisterSession (Z-Report), MenuItem Inventory, InventoryLog, StaffShift, WaiterCall SLA

CREATE TABLE IF NOT EXISTS "CashRegisterSession" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "dateKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "openingCash" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "closingCashActual" DOUBLE PRECISION,
    "expectedCash" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "variance" DOUBLE PRECISION,
    "cashSales" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "upiSales" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "udhaarAdded" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cashExpenses" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalOrders" INTEGER NOT NULL DEFAULT 0,
    "totalRevenue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalTax" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalDiscount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "note" TEXT,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "CashRegisterSession_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CashRegisterSession_restaurantId_dateKey_key"
ON "CashRegisterSession"("restaurantId", "dateKey");

CREATE INDEX IF NOT EXISTS "CashRegisterSession_restaurantId_openedAt_idx"
ON "CashRegisterSession"("restaurantId", "openedAt");

ALTER TABLE "MenuItem" ADD COLUMN IF NOT EXISTS "trackInventory" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "MenuItem" ADD COLUMN IF NOT EXISTS "stockQty" INTEGER;
ALTER TABLE "MenuItem" ADD COLUMN IF NOT EXISTS "lowStockThreshold" INTEGER NOT NULL DEFAULT 5;

CREATE TABLE IF NOT EXISTS "InventoryLog" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "menuItemId" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "stockAfter" INTEGER NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryLog_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "InventoryLog_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "InventoryLog_menuItemId_createdAt_idx"
ON "InventoryLog"("menuItemId", "createdAt");

ALTER TABLE "WaiterCall" ADD COLUMN IF NOT EXISTS "acknowledgedAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "StaffShift" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "staffId" TEXT NOT NULL,
    "clockInAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clockOutAt" TIMESTAMP(3),
    "note" TEXT,

    CONSTRAINT "StaffShift_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StaffShift_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "StaffMember"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "StaffShift_staffId_clockInAt_idx"
ON "StaffShift"("staffId", "clockInAt");

CREATE INDEX IF NOT EXISTS "StaffShift_restaurantId_clockOutAt_idx"
ON "StaffShift"("restaurantId", "clockOutAt");
