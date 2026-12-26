-- Phase 3 Scale & SaaS: Outlet slug + Float -> Decimal(10, 2) currency migration + tenant indexes (non-destructive)

ALTER TABLE "RestaurantSettings" ADD COLUMN IF NOT EXISTS "slug" TEXT NOT NULL DEFAULT 'default';
CREATE UNIQUE INDEX IF NOT EXISTS "RestaurantSettings_slug_key" ON "RestaurantSettings"("slug");

-- Convert currency columns safely using ROUND(..., 2)::numeric
ALTER TABLE "OfferConfig"
  ALTER COLUMN "discountValue" TYPE DECIMAL(10,2) USING ROUND("discountValue"::numeric, 2),
  ALTER COLUMN "minOrderAmount" TYPE DECIMAL(10,2) USING ROUND("minOrderAmount"::numeric, 2),
  ALTER COLUMN "stampMinBill" TYPE DECIMAL(10,2) USING ROUND("stampMinBill"::numeric, 2),
  ALTER COLUMN "stampRewardPercent" TYPE DECIMAL(5,2) USING ROUND("stampRewardPercent"::numeric, 2),
  ALTER COLUMN "stampMaxDiscount" TYPE DECIMAL(10,2) USING ROUND("stampMaxDiscount"::numeric, 2);

ALTER TABLE "PromoOffer"
  ALTER COLUMN "discountValue" TYPE DECIMAL(10,2) USING ROUND("discountValue"::numeric, 2),
  ALTER COLUMN "minOrderAmount" TYPE DECIMAL(10,2) USING ROUND("minOrderAmount"::numeric, 2);

ALTER TABLE "MenuItem"
  ALTER COLUMN "price" TYPE DECIMAL(10,2) USING ROUND("price"::numeric, 2);

ALTER TABLE "Customer"
  ALTER COLUMN "udhaarDue" TYPE DECIMAL(10,2) USING ROUND("udhaarDue"::numeric, 2),
  ALTER COLUMN "totalSpent" TYPE DECIMAL(10,2) USING ROUND("totalSpent"::numeric, 2);

ALTER TABLE "UdhaarLedger"
  ALTER COLUMN "amount" TYPE DECIMAL(10,2) USING ROUND("amount"::numeric, 2);

ALTER TABLE "Order"
  ALTER COLUMN "subtotal" TYPE DECIMAL(10,2) USING ROUND("subtotal"::numeric, 2),
  ALTER COLUMN "discountAmt" TYPE DECIMAL(10,2) USING ROUND("discountAmt"::numeric, 2),
  ALTER COLUMN "taxAmt" TYPE DECIMAL(10,2) USING ROUND("taxAmt"::numeric, 2),
  ALTER COLUMN "tipAmt" TYPE DECIMAL(10,2) USING ROUND("tipAmt"::numeric, 2),
  ALTER COLUMN "total" TYPE DECIMAL(10,2) USING ROUND("total"::numeric, 2),
  ALTER COLUMN "cashPaid" TYPE DECIMAL(10,2) USING ROUND("cashPaid"::numeric, 2),
  ALTER COLUMN "upiPaid" TYPE DECIMAL(10,2) USING ROUND("upiPaid"::numeric, 2),
  ALTER COLUMN "udhaarAdded" TYPE DECIMAL(10,2) USING ROUND("udhaarAdded"::numeric, 2);

ALTER TABLE "OrderItem"
  ALTER COLUMN "unitPrice" TYPE DECIMAL(10,2) USING ROUND("unitPrice"::numeric, 2),
  ALTER COLUMN "lineTotal" TYPE DECIMAL(10,2) USING ROUND("lineTotal"::numeric, 2);

ALTER TABLE "Expense"
  ALTER COLUMN "amount" TYPE DECIMAL(10,2) USING ROUND("amount"::numeric, 2);

ALTER TABLE "CashRegisterSession"
  ALTER COLUMN "openingCash" TYPE DECIMAL(10,2) USING ROUND("openingCash"::numeric, 2),
  ALTER COLUMN "closingCashActual" TYPE DECIMAL(10,2) USING ROUND("closingCashActual"::numeric, 2),
  ALTER COLUMN "expectedCash" TYPE DECIMAL(10,2) USING ROUND("expectedCash"::numeric, 2),
  ALTER COLUMN "variance" TYPE DECIMAL(10,2) USING ROUND("variance"::numeric, 2),
  ALTER COLUMN "cashSales" TYPE DECIMAL(10,2) USING ROUND("cashSales"::numeric, 2),
  ALTER COLUMN "upiSales" TYPE DECIMAL(10,2) USING ROUND("upiSales"::numeric, 2),
  ALTER COLUMN "udhaarAdded" TYPE DECIMAL(10,2) USING ROUND("udhaarAdded"::numeric, 2),
  ALTER COLUMN "cashExpenses" TYPE DECIMAL(10,2) USING ROUND("cashExpenses"::numeric, 2),
  ALTER COLUMN "totalRevenue" TYPE DECIMAL(10,2) USING ROUND("totalRevenue"::numeric, 2),
  ALTER COLUMN "totalTax" TYPE DECIMAL(10,2) USING ROUND("totalTax"::numeric, 2),
  ALTER COLUMN "totalDiscount" TYPE DECIMAL(10,2) USING ROUND("totalDiscount"::numeric, 2);

CREATE INDEX IF NOT EXISTS "MenuCategory_restaurantId_sortOrder_idx"
ON "MenuCategory"("restaurantId", "sortOrder");

CREATE INDEX IF NOT EXISTS "FloorTable_restaurantId_status_idx"
ON "FloorTable"("restaurantId", "status");
