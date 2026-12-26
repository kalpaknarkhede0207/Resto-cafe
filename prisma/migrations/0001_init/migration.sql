-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "RestaurantSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "name" TEXT NOT NULL DEFAULT 'Saffron & Steam Café',
    "tagline" TEXT NOT NULL DEFAULT 'Freshly Brewed • Warmly Served',
    "monogram" TEXT NOT NULL DEFAULT 'S&S',
    "logoUrl" TEXT,
    "accentPreset" TEXT NOT NULL DEFAULT 'terracotta',
    "currencySymbol" TEXT NOT NULL DEFAULT '₹',
    "locale" TEXT NOT NULL DEFAULT 'en-IN',
    "gstEnabled" BOOLEAN NOT NULL DEFAULT true,
    "gstPercent" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    "gstin" TEXT,
    "upiId" TEXT NOT NULL DEFAULT 'cafe@upi',
    "upiPayeeName" TEXT NOT NULL DEFAULT 'Saffron & Steam Café',
    "thermalPaperWidth" TEXT NOT NULL DEFAULT '80mm',
    "receiptFooter" TEXT NOT NULL DEFAULT 'Thank you for dining with us!',
    "prepWarnMinutes" INTEGER NOT NULL DEFAULT 10,
    "prepUrgentMinutes" INTEGER NOT NULL DEFAULT 18,
    "whatsappUdhaarTpl" TEXT NOT NULL DEFAULT 'Hello {name}, a friendly reminder from {restaurant} regarding your pending balance of {amount}. Thank you!',
    "whatsappBirthdayTpl" TEXT NOT NULL DEFAULT 'Happy Birthday {name}! Enjoy a special treat from {restaurant} this week — show this message when you visit!',
    "autoPromoteQueue" BOOLEAN NOT NULL DEFAULT true,
    "msgQueued" TEXT NOT NULL DEFAULT 'Thank you {name}! You''re #{position} in our queue — we''ll start crafting your order right away.',
    "msgInProcess" TEXT NOT NULL DEFAULT 'Good news! We''re preparing your order right now — please wait just a moment, it''s coming right to {table}.',
    "msgDelivered" TEXT NOT NULL DEFAULT 'Your order has been delivered to {table}! Enjoy every bite — we''d love your quick rating below.',
    "publicBaseUrl" TEXT,
    "googleReviewEnabled" BOOLEAN NOT NULL DEFAULT false,
    "googleReviewUrl" TEXT,
    "googleReviewMinStars" INTEGER NOT NULL DEFAULT 4,
    "adminEmail" TEXT NOT NULL DEFAULT 'admin@restaurant.local',
    "adminPasswordHash" TEXT NOT NULL,
    "adminPinHash" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RestaurantSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OfferConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "title" TEXT NOT NULL DEFAULT '10% Off Table QR Orders',
    "discountType" TEXT NOT NULL DEFAULT 'PERCENT',
    "discountValue" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "minOrderAmount" DOUBLE PRECISION NOT NULL DEFAULT 299,
    "stampEnabled" BOOLEAN NOT NULL DEFAULT true,
    "stampTarget" INTEGER NOT NULL DEFAULT 10,
    "stampMinBill" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "stampRewardPercent" DOUBLE PRECISION NOT NULL DEFAULT 50,
    "stampMaxDiscount" DOUBLE PRECISION NOT NULL DEFAULT 500,
    "stampRewardText" TEXT NOT NULL DEFAULT 'Up to 50% Off Your Order!',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfferConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PromoOffer" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'DISCOUNT',
    "discountType" TEXT NOT NULL DEFAULT 'PERCENT',
    "discountValue" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "minOrderAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "stampTarget" INTEGER,
    "rewardText" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PromoOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FloorTable" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "zone" TEXT NOT NULL DEFAULT 'Main Hall',
    "seats" INTEGER NOT NULL DEFAULT 4,
    "shape" TEXT NOT NULL DEFAULT 'rounded',
    "posX" DOUBLE PRECISION NOT NULL DEFAULT 40,
    "posY" DOUBLE PRECISION NOT NULL DEFAULT 40,
    "status" TEXT NOT NULL DEFAULT 'EMPTY',
    "assignedTo" TEXT,

    CONSTRAINT "FloorTable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenuCategory" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MenuCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenuItem" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DOUBLE PRECISION NOT NULL,
    "isVeg" BOOLEAN NOT NULL DEFAULT true,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "prepMinutes" INTEGER NOT NULL DEFAULT 10,
    "imageUrl" TEXT,
    "modifiersJson" TEXT NOT NULL DEFAULT '[]',

    CONSTRAINT "MenuItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "birthday" TIMESTAMP(3),
    "udhaarDue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "stamps" INTEGER NOT NULL DEFAULT 0,
    "totalVisits" INTEGER NOT NULL DEFAULT 0,
    "totalSpent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UdhaarLedger" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "mode" TEXT,
    "note" TEXT,
    "orderId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UdhaarLedger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "orderNumber" INTEGER NOT NULL,
    "kotNumber" INTEGER NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'QR',
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "tableId" TEXT,
    "customerId" TEXT,
    "guestName" TEXT,
    "notes" TEXT,
    "subtotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "discountAmt" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "taxAmt" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tipAmt" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "total" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
    "paymentMode" TEXT,
    "cashPaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "upiPaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "udhaarAdded" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "stampsEarned" INTEGER NOT NULL DEFAULT 0,
    "stampRedeemed" BOOLEAN NOT NULL DEFAULT false,
    "queueToken" INTEGER,
    "queueDate" TEXT,
    "utrRef" TEXT,
    "queuedAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "paymentVerifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "menuItemId" TEXT,
    "name" TEXT NOT NULL,
    "unitPrice" DOUBLE PRECISION NOT NULL,
    "quantity" INTEGER NOT NULL,
    "modifiersJson" TEXT NOT NULL DEFAULT '[]',
    "note" TEXT,
    "lineTotal" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WaiterCall" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "tableId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "claimedById" TEXT,
    "claimedByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "WaiterCall_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffMember" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "role" TEXT NOT NULL DEFAULT 'WAITER',
    "pinHash" TEXT NOT NULL,
    "assignedTables" TEXT NOT NULL DEFAULT 'ALL',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rating" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "orderId" TEXT,
    "customerId" TEXT,
    "tableCode" TEXT,
    "stars" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Rating_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Expense" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL DEFAULT 'default',
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'CASH',
    "incurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FloorTable_restaurantId_code_key" ON "FloorTable"("restaurantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_restaurantId_phone_key" ON "Customer"("restaurantId", "phone");

-- AddForeignKey
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "MenuCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UdhaarLedger" ADD CONSTRAINT "UdhaarLedger_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "FloorTable"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaiterCall" ADD CONSTRAINT "WaiterCall_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "FloorTable"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rating" ADD CONSTRAINT "Rating_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rating" ADD CONSTRAINT "Rating_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

