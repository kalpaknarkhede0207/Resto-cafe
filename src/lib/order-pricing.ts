import { parseModifiers } from "./format";
import { toNum } from "./money";
import type { ModifierOption } from "./types";

export class PricingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PricingError";
  }
}

export interface MenuItemPricingRow {
  id: string;
  name: string;
  price: number | { toString(): string };
  isAvailable: boolean;
  modifiersJson: string;
}

export interface RequestedOrderLine {
  menuItemId: string;
  quantity: number;
  modifiers?: { label: string; priceDelta?: number }[];
  note?: string;
}

export interface ResolvedOrderLine {
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  modifiersJson: string;
  note: string | null;
  lineTotal: number;
}

/**
 * Resolves authoritative unit prices and modifiers from the database menu rows.
 * Never trusts client-supplied priceDelta values.
 */
export function resolveOrderItems(
  menuRows: MenuItemPricingRow[],
  requestedItems: RequestedOrderLine[],
  options: { enforceAvailability?: boolean } = {}
): ResolvedOrderLine[] {
  const menuMap = new Map(menuRows.map((m) => [m.id, m]));

  return requestedItems.map((line) => {
    const item = menuMap.get(line.menuItemId);
    if (!item) {
      throw new PricingError(`Menu item not found: ${line.menuItemId}`);
    }
    if (options.enforceAvailability && !item.isAvailable) {
      throw new PricingError(`${item.name} is currently unavailable`);
    }
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 50) {
      throw new PricingError(`Invalid quantity for ${item.name}`);
    }

    const groups = parseModifiers(item.modifiersJson);
    const optionIndex = new Map<
      string,
      { groupName: string; multiSelect: boolean; option: ModifierOption }
    >();

    for (const group of groups) {
      const lowerName = group.name.toLowerCase();
      const inferredMulti =
        group.multiSelect === true ||
        lowerName.includes("add-on") ||
        lowerName.includes("addon") ||
        lowerName.includes("extra") ||
        lowerName.includes("topping");

      for (const opt of group.options) {
        const cleanLabel = opt.label.trim();
        const safeDelta = Number.isFinite(opt.priceDelta) ? Math.max(0, opt.priceDelta) : 0;
        optionIndex.set(cleanLabel.toLowerCase(), {
          groupName: group.name,
          multiSelect: inferredMulti,
          option: { label: cleanLabel, priceDelta: safeDelta },
        });
      }
    }

    const seenLabels = new Set<string>();
    const singleSelectGroupsPicked = new Set<string>();
    const resolvedMods: ModifierOption[] = [];

    for (const requestedMod of line.modifiers ?? []) {
      const key = requestedMod.label.trim().toLowerCase();
      const match = optionIndex.get(key);
      if (!match) {
        throw new PricingError(`Invalid modifier "${requestedMod.label}" for ${item.name}`);
      }
      if (seenLabels.has(key)) {
        continue; // deduplicate identical option
      }
      if (!match.multiSelect) {
        if (singleSelectGroupsPicked.has(match.groupName)) {
          throw new PricingError(
            `Only one option allowed for "${match.groupName}" on ${item.name}`
          );
        }
        singleSelectGroupsPicked.add(match.groupName);
      }
      seenLabels.add(key);
      resolvedMods.push(match.option);
    }

    const basePrice = Math.max(0, toNum(item.price));
    const modDelta = resolvedMods.reduce((sum, mod) => sum + mod.priceDelta, 0);
    const unitPrice = Math.round((basePrice + modDelta) * 100) / 100;
    const lineTotal = Math.round(unitPrice * line.quantity * 100) / 100;

    return {
      menuItemId: item.id,
      name: item.name,
      unitPrice,
      quantity: line.quantity,
      modifiersJson: JSON.stringify(resolvedMods),
      note: line.note?.trim() || null,
      lineTotal,
    };
  });
}
