import type { Prisma } from "@prisma/client";

export class InventoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InventoryError";
  }
}

export interface StockLineRequest {
  menuItemId: string;
  name: string;
  quantity: number;
}

/**
 * Atomically decrements stock for tracked menu items inside a Prisma transaction.
 * Automatically marks an item unavailable when stockQty hits 0.
 * Returns IDs of menu items whose availability or stock changed so callers can emit SSE.
 */
export async function decrementStockForItems(
  tx: Prisma.TransactionClient,
  lines: StockLineRequest[],
  note?: string
): Promise<string[]> {
  if (lines.length === 0) return [];

  const qtyByItem = new Map<string, { name: string; quantity: number }>();
  for (const l of lines) {
    const prev = qtyByItem.get(l.menuItemId);
    qtyByItem.set(l.menuItemId, {
      name: l.name,
      quantity: (prev?.quantity ?? 0) + l.quantity,
    });
  }

  const menuIds = Array.from(qtyByItem.keys());
  const rows = await tx.menuItem.findMany({
    where: { id: { in: menuIds } },
    select: { id: true, name: true, trackInventory: true, stockQty: true },
  });

  const changedIds: string[] = [];
  for (const row of rows) {
    if (!row.trackInventory || row.stockQty === null) continue;
    const req = qtyByItem.get(row.id);
    if (!req || req.quantity <= 0) continue;

    const updated = await tx.menuItem.updateMany({
      where: { id: row.id, stockQty: { gte: req.quantity } },
      data: { stockQty: { decrement: req.quantity } },
    });

    if (updated.count !== 1) {
      throw new InventoryError(
        row.stockQty <= 0
          ? `${row.name} is sold out.`
          : `Only ${row.stockQty} left of ${row.name}.`
      );
    }

    const after = await tx.menuItem.findUnique({
      where: { id: row.id },
      select: { stockQty: true },
    });
    const stockAfter = Math.max(0, after?.stockQty ?? 0);

    if (stockAfter === 0) {
      await tx.menuItem.update({
        where: { id: row.id },
        data: { isAvailable: false },
      });
    }

    await tx.inventoryLog.create({
      data: {
        menuItemId: row.id,
        delta: -req.quantity,
        reason: "ORDER",
        stockAfter,
        note: note ?? null,
      },
    });
    changedIds.push(row.id);
  }

  return changedIds;
}

/**
 * Restores stock quantities for tracked items on a cancelled order.
 */
export async function restoreStockForOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  note?: string
): Promise<string[]> {
  const orderItems = await tx.orderItem.findMany({
    where: { orderId, menuItemId: { not: null } },
    select: { menuItemId: true, quantity: true },
  });
  if (orderItems.length === 0) return [];

  const qtyByItem = new Map<string, number>();
  for (const oi of orderItems) {
    if (!oi.menuItemId) continue;
    qtyByItem.set(oi.menuItemId, (qtyByItem.get(oi.menuItemId) ?? 0) + oi.quantity);
  }

  const rows = await tx.menuItem.findMany({
    where: { id: { in: Array.from(qtyByItem.keys()) } },
    select: { id: true, trackInventory: true, stockQty: true, isAvailable: true },
  });

  const changedIds: string[] = [];
  for (const row of rows) {
    if (!row.trackInventory || row.stockQty === null) continue;
    const qty = qtyByItem.get(row.id) ?? 0;
    if (qty <= 0) continue;

    const updated = await tx.menuItem.update({
      where: { id: row.id },
      data: {
        stockQty: { increment: qty },
        ...(row.stockQty === 0 && !row.isAvailable ? { isAvailable: true } : {}),
      },
      select: { stockQty: true },
    });

    await tx.inventoryLog.create({
      data: {
        menuItemId: row.id,
        delta: qty,
        reason: "CANCEL_RESTORE",
        stockAfter: updated.stockQty ?? 0,
        note: note ?? `Order ${orderId} cancelled`,
      },
    });
    changedIds.push(row.id);
  }

  return changedIds;
}
