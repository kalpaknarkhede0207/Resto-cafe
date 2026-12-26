import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function main() {
  console.log("Seeding Restaurant OS database...");

  // 1. Settings (white-label customizable)
  const existingSettings = await prisma.restaurantSettings.findUnique({ where: { id: "default" } });
  if (!existingSettings) {
    await prisma.restaurantSettings.create({
      data: {
        id: "default",
        name: "Saffron & Steam Café",
        tagline: "Craft Coffee • Wood-Fired Plates",
        monogram: "S&S",
        accentPreset: "terracotta",
        currencySymbol: "₹",
        locale: "en-IN",
        gstEnabled: true,
        gstPercent: 5.0,
        gstin: "27AABCS1429B1Z5",
        upiId: "saffronsteam@upi",
        upiPayeeName: "Saffron & Steam Café",
        thermalPaperWidth: "80mm",
        receiptFooter: "Thank you for visiting! Scan table QR to rate us.",
        prepWarnMinutes: 10,
        prepUrgentMinutes: 18,
        adminEmail: process.env.SEED_ADMIN_EMAIL || "admin@restaurant.local",
        adminPasswordHash: hashSecret(process.env.SEED_ADMIN_PASSWORD || "Admin@123"),
        adminPinHash: hashSecret(process.env.SEED_ADMIN_PIN || "1234"),
      },
    });
  }

  // 2. Offer Config (10-Order Stamp Loyalty -> Up to 50% Off!)
  await prisma.offerConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      isActive: true,
      title: "10% Off Table QR Orders",
      discountType: "PERCENT",
      discountValue: 10,
      minOrderAmount: 299,
      stampEnabled: true,
      stampTarget: 10,
      stampMinBill: 0,
      stampRewardPercent: 50,
      stampMaxDiscount: 500,
      stampRewardText: "Up to 50% Off Your Order!",
    },
  });

  // 2b. Multiple Custom Promo Offers (Discount & Stamp)
  const existingPromoCount = await prisma.promoOffer.count();
  if (existingPromoCount === 0) {
    await prisma.promoOffer.createMany({
      data: [
        {
          title: "10% Off Table QR Orders",
          kind: "DISCOUNT",
          discountType: "PERCENT",
          discountValue: 10,
          minOrderAmount: 299,
          isActive: true,
        },
        {
          title: "10-Order Loyalty Card",
          kind: "STAMP",
          discountType: "PERCENT",
          discountValue: 50,
          minOrderAmount: 0,
          stampTarget: 10,
          rewardText: "Up to 50% off your 10th+ order!",
          isActive: true,
        },
        {
          title: "Evening Chai & Bite Combo",
          kind: "DISCOUNT",
          discountType: "FLAT",
          discountValue: 75,
          minOrderAmount: 450,
          isActive: false,
        },
      ],
    });
  }

  // Skip re-seeding relational demo records if tables already exist
  const existingTables = await prisma.floorTable.count();
  if (existingTables > 0) {
    // Idempotent backfill for existing Render databases: attach curated dish photos if missing
    const photoBackfill: Record<string, string> = {
      "House Cold Brew": "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=480&q=80",
      "Saffron Cardamom Latte": "https://images.unsplash.com/photo-1534778101976-62847782c213?auto=format&fit=crop&w=480&q=80",
      "Masala Chai Pot": "https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?auto=format&fit=crop&w=480&q=80",
      "Matcha Yuzu Tonic": "https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=480&q=80",
      "Crispy Paneer Bao": "https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=480&q=80",
      "Truffle Herb Fries": "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=480&q=80",
      "Smoked Chicken Skewers": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=480&q=80",
      "Burrata & Tomato Bruschetta": "https://images.unsplash.com/photo-1572695157366-5e585ab2b69f?auto=format&fit=crop&w=480&q=80",
      "Wood-Fired Margherita": "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=480&q=80",
      "Butter Chicken Flatbread": "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=480&q=80",
      "Wild Mushroom Risotto": "https://images.unsplash.com/photo-1476124369491-e7addf5db371?auto=format&fit=crop&w=480&q=80",
      "Chargrilled Pesto Bowl": "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=480&q=80",
      "Sea-Salt Chocolate Tart": "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=480&q=80",
      "Burnt Basque Cheesecake": "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=480&q=80",
      "Pistachio Croissant": "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=480&q=80",
      "Classic Tiramisu Jar": "https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=480&q=80",
    };
    for (const [name, imageUrl] of Object.entries(photoBackfill)) {
      await prisma.menuItem.updateMany({
        where: { name, imageUrl: null },
        data: { imageUrl },
      });
    }
    const existingStaff = await prisma.staffMember.count();
    if (existingStaff === 0) {
      await prisma.staffMember.createMany({
        data: [
          {
            name: "Rohan",
            phone: "9810001122",
            role: "WAITER",
            pinHash: hashSecret("2222"),
            assignedTables: "T-01,T-02,T-05",
            isActive: true,
          },
          {
            name: "Meera",
            phone: "9810003344",
            role: "WAITER",
            pinHash: hashSecret("3333"),
            assignedTables: "ALL",
            isActive: true,
          },
        ],
      });
    }
    // Idempotent backfill for Extras category (water bottles, ice creams, cold drinks, snacks)
    const extrasCat = await prisma.menuCategory.findFirst({
      where: { name: { contains: "Extras" } },
    });
    if (!extrasCat) {
      const catCount = await prisma.menuCategory.count();
      const createdExtras = await prisma.menuCategory.create({
        data: { name: "Extras (Water, Ice Cream & Grab)", sortOrder: catCount + 1 },
      });
      await prisma.menuItem.createMany({
        data: [
          { categoryId: createdExtras.id, name: "Mineral Water Bottle (1L)", description: "Chilled packaged drinking water.", price: 30, isVeg: true, prepMinutes: 1, imageUrl: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
          { categoryId: createdExtras.id, name: "Sparkling Water Can", description: "Crisp chilled sparkling mineral water.", price: 60, isVeg: true, prepMinutes: 1, imageUrl: "https://images.unsplash.com/photo-1523362628745-0c100150b504?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
          { categoryId: createdExtras.id, name: "Belgian Chocolate Ice Cream", description: "Rich single scoop served chilled.", price: 110, isVeg: true, prepMinutes: 2, imageUrl: "https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
          { categoryId: createdExtras.id, name: "Vanilla Bean Ice Cream Cup", description: "Creamy Madagascar vanilla scoop.", price: 90, isVeg: true, prepMinutes: 2, imageUrl: "https://images.unsplash.com/photo-1570197788417-0e82375c9371?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
          { categoryId: createdExtras.id, name: "Fresh Lime Soda", description: "Sweet, salted or mixed chilled fizzy cooler.", price: 95, isVeg: true, prepMinutes: 3, imageUrl: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
          { categoryId: createdExtras.id, name: "Classic Salted Chips Bowl", description: "Crispy golden kettle chips to share.", price: 70, isVeg: true, prepMinutes: 1, imageUrl: "https://images.unsplash.com/photo-1566478989037-eec170784d0b?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
        ],
      });
    }
    // Upgrade existing Add-ons modifier groups to multiSelect: true
    const itemsWithMods = await prisma.menuItem.findMany({
      where: { modifiersJson: { contains: "Add-ons" } },
      select: { id: true, modifiersJson: true },
    });
    for (const mi of itemsWithMods) {
      try {
        const parsed = JSON.parse(mi.modifiersJson) as { name: string; multiSelect?: boolean; options: unknown[] }[];
        let changed = false;
        const next = parsed.map((g) => {
          if (g.name.toLowerCase().includes("add-on") && !g.multiSelect) {
            changed = true;
            return { ...g, multiSelect: true };
          }
          return g;
        });
        if (changed) {
          await prisma.menuItem.update({
            where: { id: mi.id },
            data: { modifiersJson: JSON.stringify(next) },
          });
        }
      } catch {}
    }
    console.log("Database already seeded — backfilled missing photos, extras, multi-select & starter staff.");
    return;
  }

  // 3. Floor Plan Tables (clean 2D dining room coordinates inside 600x360 SVG viewbox)
  const tableSeeds = [
    { code: "T-01", label: "Window 1", zone: "Window", seats: 2, shape: "round", posX: 16, posY: 42, status: "ORDERING", assignedTo: "Rohan" },
    { code: "T-02", label: "Window 2", zone: "Window", seats: 2, shape: "round", posX: 158, posY: 42, status: "EMPTY", assignedTo: null },
    { code: "T-03", label: "Center 3", zone: "Main Hall", seats: 4, shape: "rounded", posX: 300, posY: 42, status: "ORDERING", assignedTo: "Meera" },
    { code: "T-04", label: "Corner 4", zone: "Main Hall", seats: 4, shape: "rounded", posX: 442, posY: 42, status: "BILL_REQUESTED", assignedTo: "Meera" },
    { code: "T-05", label: "Booth 5", zone: "Main Hall", seats: 6, shape: "rect", posX: 16, posY: 182, status: "ORDERING", assignedTo: "Rohan" },
    { code: "T-06", label: "Garden 6", zone: "Patio", seats: 4, shape: "rounded", posX: 170, posY: 182, status: "SEATED", assignedTo: "Kabir" },
    { code: "T-07", label: "Garden 7", zone: "Patio", seats: 4, shape: "rounded", posX: 312, posY: 182, status: "EMPTY", assignedTo: null },
    { code: "T-08", label: "Chef Bar", zone: "Patio", seats: 2, shape: "round", posX: 454, posY: 182, status: "EMPTY", assignedTo: null },
  ];

  const tables: Record<string, { id: string; code: string }> = {};
  for (const t of tableSeeds) {
    const created = await prisma.floorTable.create({ data: t });
    tables[t.code] = { id: created.id, code: created.code };
  }

  // 4. Menu Categories & Items
  const catCoffee = await prisma.menuCategory.create({ data: { name: "Craft Coffee & Teas", sortOrder: 1 } });
  const catSmall = await prisma.menuCategory.create({ data: { name: "Small Plates", sortOrder: 2 } });
  const catMains = await prisma.menuCategory.create({ data: { name: "Mains & Bowls", sortOrder: 3 } });
  const catDessert = await prisma.menuCategory.create({ data: { name: "Bakery & Desserts", sortOrder: 4 } });
  const catExtras = await prisma.menuCategory.create({ data: { name: "Extras (Water, Ice Cream & Grab)", sortOrder: 5 } });

  const coffeeMods = JSON.stringify([
    {
      name: "Size",
      options: [
        { label: "Regular", priceDelta: 0 },
        { label: "Large", priceDelta: 50 },
      ],
    },
    {
      name: "Milk",
      options: [
        { label: "Full Cream", priceDelta: 0 },
        { label: "Oat Milk", priceDelta: 45 },
        { label: "Almond Milk", priceDelta: 45 },
      ],
    },
  ]);

  const spiceMods = JSON.stringify([
    {
      name: "Spice Level",
      options: [
        { label: "Mild", priceDelta: 0 },
        { label: "Medium", priceDelta: 0 },
        { label: "Fiery", priceDelta: 0 },
      ],
    },
    {
      name: "Add-ons",
      multiSelect: true,
      options: [
        { label: "Extra Cheese", priceDelta: 40 },
        { label: "Garlic Dip", priceDelta: 25 },
      ],
    },
  ]);

  const menuSeeds = [
    { categoryId: catCoffee.id, name: "House Cold Brew", description: "18-hour steeped Chikmagalur Arabica over crystal ice.", price: 210, isVeg: true, prepMinutes: 5, imageUrl: "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=480&q=80", modifiersJson: coffeeMods },
    { categoryId: catCoffee.id, name: "Saffron Cardamom Latte", description: "Velvety double-shot espresso infused with Kashmir saffron.", price: 240, isVeg: true, prepMinutes: 6, imageUrl: "https://images.unsplash.com/photo-1534778101976-62847782c213?auto=format&fit=crop&w=480&q=80", modifiersJson: coffeeMods },
    { categoryId: catCoffee.id, name: "Masala Chai Pot", description: "Assam loose-leaf brewed with crushed ginger & green cardamom.", price: 150, isVeg: true, prepMinutes: 7, imageUrl: "https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
    { categoryId: catCoffee.id, name: "Matcha Yuzu Tonic", description: "Ceremonial matcha layered over sparkling citrus tonic.", price: 260, isVeg: true, prepMinutes: 5, imageUrl: "https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },

    { categoryId: catSmall.id, name: "Crispy Paneer Bao", description: "Soft steamed buns, chili-glazed paneer, pickled slaw.", price: 290, isVeg: true, prepMinutes: 12, imageUrl: "https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=480&q=80", modifiersJson: spiceMods },
    { categoryId: catSmall.id, name: "Truffle Herb Fries", description: "Hand-cut potatoes tossed with parmesan & rosemary.", price: 220, isVeg: true, prepMinutes: 10, imageUrl: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=480&q=80", modifiersJson: spiceMods },
    { categoryId: catSmall.id, name: "Smoked Chicken Skewers", description: "Charred thighs, roasted garlic yogurt, sumac.", price: 340, isVeg: false, prepMinutes: 14, imageUrl: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=480&q=80", modifiersJson: spiceMods },
    { categoryId: catSmall.id, name: "Burrata & Tomato Bruschetta", description: "Sourdough toast, heirloom cherry tomatoes, basil oil.", price: 360, isVeg: true, prepMinutes: 8, imageUrl: "https://images.unsplash.com/photo-1572695157366-5e585ab2b69f?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },

    { categoryId: catMains.id, name: "Wood-Fired Margherita", description: "San Marzano sauce, fresh mozzarella, charred basil crust.", price: 420, isVeg: true, prepMinutes: 16, imageUrl: "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=480&q=80", modifiersJson: spiceMods },
    { categoryId: catMains.id, name: "Butter Chicken Flatbread", description: "Slow-simmered makhani, fenugreek cream, pickled onions.", price: 480, isVeg: false, prepMinutes: 17, imageUrl: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=480&q=80", modifiersJson: spiceMods },
    { categoryId: catMains.id, name: "Wild Mushroom Risotto", description: "Arborio rice, porcini butter, aged parmesan crisp.", price: 460, isVeg: true, prepMinutes: 18, imageUrl: "https://images.unsplash.com/photo-1476124369491-e7addf5db371?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
    { categoryId: catMains.id, name: "Chargrilled Pesto Bowl", description: "Herb quinoa, zucchini, blistered peppers, toasted pine nuts.", price: 390, isVeg: true, prepMinutes: 13, imageUrl: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },

    { categoryId: catDessert.id, name: "Sea-Salt Chocolate Tart", description: "70% dark ganache in almond shortcrust.", price: 260, isVeg: true, prepMinutes: 4, imageUrl: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
    { categoryId: catDessert.id, name: "Burnt Basque Cheesecake", description: "Caramelized top with warm berry compote.", price: 310, isVeg: true, prepMinutes: 4, imageUrl: "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
    { categoryId: catDessert.id, name: "Pistachio Croissant", description: "Flaky laminated pastry filled with roasted pistachio cream.", price: 210, isVeg: true, prepMinutes: 3, imageUrl: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
    { categoryId: catDessert.id, name: "Classic Tiramisu Jar", description: "Espresso-soaked savoiardi with whipped mascarpone.", price: 290, isVeg: true, prepMinutes: 3, imageUrl: "https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },

    { categoryId: catExtras.id, name: "Mineral Water Bottle (1L)", description: "Chilled packaged drinking water.", price: 30, isVeg: true, prepMinutes: 1, imageUrl: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
    { categoryId: catExtras.id, name: "Sparkling Water Can", description: "Crisp chilled sparkling mineral water.", price: 60, isVeg: true, prepMinutes: 1, imageUrl: "https://images.unsplash.com/photo-1523362628745-0c100150b504?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
    { categoryId: catExtras.id, name: "Belgian Chocolate Ice Cream", description: "Rich single scoop served chilled.", price: 110, isVeg: true, prepMinutes: 2, imageUrl: "https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
    { categoryId: catExtras.id, name: "Vanilla Bean Ice Cream Cup", description: "Creamy Madagascar vanilla scoop.", price: 90, isVeg: true, prepMinutes: 2, imageUrl: "https://images.unsplash.com/photo-1570197788417-0e82375c9371?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
    { categoryId: catExtras.id, name: "Fresh Lime Soda", description: "Sweet, salted or mixed chilled fizzy cooler.", price: 95, isVeg: true, prepMinutes: 3, imageUrl: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
    { categoryId: catExtras.id, name: "Classic Salted Chips Bowl", description: "Crispy golden kettle chips to share.", price: 70, isVeg: true, prepMinutes: 1, imageUrl: "https://images.unsplash.com/photo-1566478989037-eec170784d0b?auto=format&fit=crop&w=480&q=80", modifiersJson: "[]" },
  ];

  const menuMap: Record<string, { id: string; name: string; price: number }> = {};
  for (const item of menuSeeds) {
    const created = await prisma.menuItem.create({ data: item });
    menuMap[item.name] = { id: created.id, name: created.name, price: Number(created.price.toString()) };
  }

  // 5. Customers (with Udhaar & upcoming birthdays)
  const now = new Date();
  const plusDays = (d: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);

  const custRahul = await prisma.customer.create({
    data: {
      name: "Rahul Kulkarni",
      phone: "9820112233",
      udhaarDue: 640,
      stamps: 3,
      totalVisits: 9,
      totalSpent: 4820,
      birthday: new Date(1994, plusDays(2).getMonth(), plusDays(2).getDate()),
      notes: "Prefers oat milk lattes",
    },
  });
  await prisma.udhaarLedger.createMany({
    data: [
      { customerId: custRahul.id, type: "DEBIT", amount: 940, mode: "ORDER", note: "Lunch with team" },
      { customerId: custRahul.id, type: "PAYMENT", amount: 300, mode: "UPI", note: "Partial UPI repayment" },
    ],
  });

  const custPriya = await prisma.customer.create({
    data: {
      name: "Priya Deshmukh",
      phone: "9820445566",
      udhaarDue: 0,
      stamps: 4,
      totalVisits: 14,
      totalSpent: 7350,
      birthday: new Date(1996, plusDays(1).getMonth(), plusDays(1).getDate()),
      notes: "Regular morning guest — 1 stamp away from reward!",
    },
  });

  const custArjun = await prisma.customer.create({
    data: {
      name: "Arjun Mehta",
      phone: "9820778899",
      udhaarDue: 1180,
      stamps: 2,
      totalVisits: 6,
      totalSpent: 3910,
      birthday: new Date(1991, plusDays(5).getMonth(), plusDays(5).getDate()),
      notes: "Monthly tab settled every Friday",
    },
  });
  await prisma.udhaarLedger.create({
    data: { customerId: custArjun.id, type: "DEBIT", amount: 1180, mode: "ORDER", note: "Evening snacks & coffees" },
  });

  const custNeha = await prisma.customer.create({
    data: {
      name: "Neha Sharma",
      phone: "9820334455",
      udhaarDue: 290,
      stamps: 1,
      totalVisits: 4,
      totalSpent: 1920,
      birthday: new Date(1998, 7, 14),
    },
  });
  await prisma.udhaarLedger.create({
    data: { customerId: custNeha.id, type: "DEBIT", amount: 290, mode: "ORDER", note: "Takeaway tiramisu" },
  });

  const custVikram = await prisma.customer.create({
    data: {
      name: "Vikram Nair",
      phone: "9820990011",
      udhaarDue: 0,
      stamps: 10,
      totalVisits: 11,
      totalSpent: 6100,
      birthday: new Date(1989, 2, 22),
      notes: "10/10 stamps unlocked — eligible for up to 50% off!",
    },
  });

  // Helper to create orders with clean timestamps & daily queue tokens
  const minsAgo = (m: number) => new Date(Date.now() - m * 60000);
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const createOrder = async (cfg: {
    orderNumber: number;
    kotNumber: number;
    queueToken: number;
    source: string;
    status: string;
    tableCode?: string;
    customerId?: string;
    guestName?: string;
    notes?: string;
    paymentStatus: string;
    paymentMode?: string;
    utrRef?: string;
    cashPaid?: number;
    upiPaid?: number;
    udhaarAdded?: number;
    discountAmt?: number;
    createdAt: Date;
    queuedAt?: Date;
    startedAt?: Date;
    deliveredAt?: Date;
    lines: { name: string; qty: number; note?: string }[];
  }) => {
    const items = cfg.lines.map((l) => {
      const m = menuMap[l.name];
      return {
        menuItemId: m.id,
        name: m.name,
        unitPrice: m.price,
        quantity: l.qty,
        lineTotal: m.price * l.qty,
        modifiersJson: "[]",
        note: l.note ?? null,
      };
    });
    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    const discountAmt = cfg.discountAmt ?? 0;
    const taxAmt = Number((((subtotal - discountAmt) * 5) / 100).toFixed(2));
    const total = Number((subtotal - discountAmt + taxAmt).toFixed(2));

    return prisma.order.create({
      data: {
        orderNumber: cfg.orderNumber,
        kotNumber: cfg.kotNumber,
        queueToken: cfg.queueToken,
        queueDate: todayKey,
        utrRef: cfg.utrRef ?? null,
        source: cfg.source,
        status: cfg.status,
        tableId: cfg.tableCode ? tables[cfg.tableCode].id : null,
        customerId: cfg.customerId ?? null,
        guestName: cfg.guestName ?? null,
        notes: cfg.notes ?? null,
        subtotal,
        discountAmt,
        taxAmt,
        total,
        paymentStatus: cfg.paymentStatus,
        paymentMode: cfg.paymentMode ?? null,
        cashPaid: cfg.cashPaid ?? (cfg.paymentMode === "CASH" && cfg.paymentStatus === "PAID" ? total : 0),
        upiPaid: cfg.upiPaid ?? (cfg.paymentMode === "UPI" && cfg.paymentStatus === "PAID" ? total : 0),
        udhaarAdded: cfg.udhaarAdded ?? (cfg.paymentMode === "UDHAAR" ? total : 0),
        createdAt: cfg.createdAt,
        queuedAt: cfg.queuedAt ?? cfg.createdAt,
        startedAt: cfg.startedAt ?? null,
        deliveredAt: cfg.deliveredAt ?? null,
        completedAt: cfg.status === "DELIVERED" ? cfg.deliveredAt ?? minsAgo(15) : null,
        paymentVerifiedAt: cfg.paymentStatus === "PAID" ? cfg.createdAt : null,
        items: { create: items },
      },
    });
  };

  // Active solo-owner FIFO queue: 1 IN_PROCESS (Q-05) + 3 QUEUED (Q-06, Q-07, Q-08)
  await createOrder({
    orderNumber: 1038,
    kotNumber: 18,
    queueToken: 5,
    source: "QR",
    status: "IN_PROCESS",
    tableCode: "T-04",
    customerId: custRahul.id,
    guestName: "Rahul Kulkarni",
    paymentStatus: "PENDING_VERIFY",
    paymentMode: "UPI",
    utrRef: "4821",
    createdAt: minsAgo(9),
    queuedAt: minsAgo(9),
    startedAt: minsAgo(6),
    lines: [
      { name: "Butter Chicken Flatbread", qty: 1 },
      { name: "Smoked Chicken Skewers", qty: 1 },
      { name: "Masala Chai Pot", qty: 2 },
    ],
  });

  await createOrder({
    orderNumber: 1039,
    kotNumber: 19,
    queueToken: 6,
    source: "QR",
    status: "QUEUED",
    tableCode: "T-01",
    guestName: "Ananya Verma",
    paymentStatus: "PAID",
    paymentMode: "UPI",
    utrRef: "9034",
    createdAt: minsAgo(7),
    queuedAt: minsAgo(7),
    lines: [
      { name: "Burrata & Tomato Bruschetta", qty: 1 },
      { name: "Matcha Yuzu Tonic", qty: 2 },
    ],
  });

  await createOrder({
    orderNumber: 1040,
    kotNumber: 20,
    queueToken: 7,
    source: "QR",
    status: "QUEUED",
    tableCode: "T-03",
    customerId: custPriya.id,
    guestName: "Priya Deshmukh",
    paymentStatus: "CASH_PENDING",
    paymentMode: "CASH",
    createdAt: minsAgo(5),
    queuedAt: minsAgo(5),
    lines: [
      { name: "Wood-Fired Margherita", qty: 1 },
      { name: "Saffron Cardamom Latte", qty: 2 },
    ],
  });

  await createOrder({
    orderNumber: 1041,
    kotNumber: 21,
    queueToken: 8,
    source: "QR",
    status: "QUEUED",
    tableCode: "T-05",
    guestName: "Aarav + 3",
    notes: "Less ice in cold brew please",
    paymentStatus: "PENDING_VERIFY",
    paymentMode: "UPI",
    utrRef: "7712",
    createdAt: minsAgo(2),
    queuedAt: minsAgo(2),
    lines: [
      { name: "House Cold Brew", qty: 2 },
      { name: "Crispy Paneer Bao", qty: 1 },
      { name: "Truffle Herb Fries", qty: 1 },
    ],
  });

  // Delivered & paid orders for today's accounting & peak hours chart
  const billOrder = await createOrder({
    orderNumber: 1037,
    kotNumber: 17,
    queueToken: 4,
    source: "QR",
    status: "DELIVERED",
    tableCode: "T-02",
    customerId: custVikram.id,
    paymentStatus: "PAID",
    paymentMode: "UPI",
    discountAmt: 90,
    createdAt: minsAgo(95),
    deliveredAt: minsAgo(78),
    lines: [
      { name: "Wild Mushroom Risotto", qty: 1 },
      { name: "Saffron Cardamom Latte", qty: 2 },
    ],
  });

  await createOrder({
    orderNumber: 1036,
    kotNumber: 16,
    queueToken: 3,
    source: "TAKEAWAY",
    status: "DELIVERED",
    customerId: custNeha.id,
    paymentStatus: "UDHAAR",
    paymentMode: "UDHAAR",
    createdAt: minsAgo(140),
    deliveredAt: minsAgo(130),
    lines: [{ name: "Classic Tiramisu Jar", qty: 1 }],
  });

  await createOrder({
    orderNumber: 1035,
    kotNumber: 15,
    queueToken: 2,
    source: "WALK_IN",
    status: "DELIVERED",
    tableCode: "T-07",
    paymentStatus: "PAID",
    paymentMode: "CASH",
    createdAt: minsAgo(210),
    deliveredAt: minsAgo(190),
    lines: [
      { name: "Chargrilled Pesto Bowl", qty: 2 },
      { name: "Pistachio Croissant", qty: 2 },
      { name: "Burnt Basque Cheesecake", qty: 1 },
    ],
  });

  await createOrder({
    orderNumber: 1034,
    kotNumber: 14,
    queueToken: 1,
    source: "QR",
    status: "DELIVERED",
    tableCode: "T-06",
    paymentStatus: "PAID",
    paymentMode: "UPI",
    createdAt: minsAgo(275),
    deliveredAt: minsAgo(255),
    lines: [
      { name: "House Cold Brew", qty: 3 },
      { name: "Sea-Salt Chocolate Tart", qty: 2 },
    ],
  });

  // 6. Active Call Waiter Alert (so pulsing rail is immediately demonstrable)
  await prisma.waiterCall.create({
    data: {
      tableId: tables["T-04"].id,
      reason: "BILL",
      note: "Requested UPI QR at table",
      status: "OPEN",
      createdAt: minsAgo(1),
    },
  });

  // 7. Customer Ratings
  await prisma.rating.createMany({
    data: [
      { tableCode: "T-02", customerId: custVikram.id, stars: 5, comment: "Mushroom risotto and saffron latte were incredible!", createdAt: minsAgo(60) },
      { tableCode: "T-07", stars: 5, comment: "Fast QR ordering — food reached the table piping hot.", createdAt: minsAgo(130) },
      { tableCode: "T-06", stars: 4, comment: "Great ambience and chocolate tart. Slightly busy patio.", createdAt: minsAgo(220) },
      { tableCode: "T-01", orderId: billOrder.id, customerId: custRahul.id, stars: 5, comment: "Love the one-tap Call Waiter and loyalty stamps!", createdAt: minsAgo(340) },
    ],
  });

  // 8. Daily Expenses (for Poora Hisaab net profit)
  await prisma.expense.createMany({
    data: [
      { category: "Ingredients", description: "Fresh dairy, microgreens & sourdough", amount: 1450, mode: "CASH", incurredAt: minsAgo(320) },
      { category: "Ingredients", description: "Roasted Arabica beans restock", amount: 980, mode: "UPI", incurredAt: minsAgo(240) },
      { category: "Packaging", description: "Kraft takeaway bags & cups", amount: 420, mode: "CASH", incurredAt: minsAgo(180) },
      { category: "Utilities", description: "LPG cylinder refill", amount: 910, mode: "UPI", incurredAt: minsAgo(120) },
    ],
  });

  // 9. Demo Staff Members (for /staff Waiter Call dashboard)
  const existingStaff = await prisma.staffMember.count();
  if (existingStaff === 0) {
    await prisma.staffMember.createMany({
      data: [
        {
          name: "Rohan",
          phone: "9810001122",
          role: "WAITER",
          pinHash: hashSecret("2222"),
          assignedTables: "T-01,T-02,T-05",
          isActive: true,
        },
        {
          name: "Meera",
          phone: "9810003344",
          role: "WAITER",
          pinHash: hashSecret("3333"),
          assignedTables: "ALL",
          isActive: true,
        },
      ],
    });
  }

  console.log("Seed complete! Admin PIN: 1234 | Staff PINs: 2222 (Rohan), 3333 (Meera)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
