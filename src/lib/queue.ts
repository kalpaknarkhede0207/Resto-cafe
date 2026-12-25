import type { OrderDTO } from "./types";

export const ACTIVE_QUEUE_STATUSES = ["QUEUED", "IN_PROCESS", "NEW", "PREPARING", "READY"] as const;
export const IN_PROCESS_STATUSES = ["IN_PROCESS", "PREPARING"] as const;
export const QUEUED_STATUSES = ["QUEUED", "NEW", "READY"] as const;

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatQueueToken(token: number | null | undefined): string {
  if (!token || token <= 0) return "—";
  return `Q-${String(token).padStart(2, "0")}`;
}

export function normalizeOrderStatus(
  status: string
): "AWAITING_PAYMENT" | "QUEUED" | "IN_PROCESS" | "DELIVERED" | "CANCELLED" {
  if (status === "AWAITING_PAYMENT") return "AWAITING_PAYMENT";
  if (status === "IN_PROCESS" || status === "PREPARING") return "IN_PROCESS";
  if (status === "DELIVERED" || status === "COMPLETED") return "DELIVERED";
  if (status === "CANCELLED") return "CANCELLED";
  return "QUEUED";
}

export function estimateOrderPrepMinutes(
  items: { prepMinutes?: number | null; quantity: number }[]
): number {
  if (items.length === 0) return 6;
  const maxItem = items.reduce((mx, i) => Math.max(mx, i.prepMinutes ?? 6), 5);
  const qtyBonus = Math.min(6, Math.max(0, items.reduce((s, i) => s + i.quantity, 0) - 2));
  return Math.max(4, maxItem + qtyBonus);
}

export interface QueueMeta {
  queuePosition: number; // 0 when IN_PROCESS, 1..N when QUEUED, -1 otherwise
  ordersAhead: number;
  etaMin: number;
  etaMax: number;
}

export function computeQueueMetaMap<
  T extends {
    id: string;
    status: string;
    queuedAt?: string | Date | null;
    startedAt?: string | Date | null;
    createdAt: string | Date;
    items: { quantity: number; prepMinutes?: number | null }[];
  }
>(orders: T[]): Map<string, QueueMeta> {
  const map = new Map<string, QueueMeta>();
  const now = Date.now();

  const inProcess = orders
    .filter((o) => normalizeOrderStatus(o.status) === "IN_PROCESS")
    .sort((a, b) => {
      const ta = new Date(a.startedAt ?? a.queuedAt ?? a.createdAt).getTime();
      const tb = new Date(b.startedAt ?? b.queuedAt ?? b.createdAt).getTime();
      return ta - tb;
    });

  const queued = orders
    .filter((o) => normalizeOrderStatus(o.status) === "QUEUED")
    .sort((a, b) => {
      const ta = new Date(a.queuedAt ?? a.createdAt).getTime();
      const tb = new Date(b.queuedAt ?? b.createdAt).getTime();
      return ta - tb;
    });

  let remainingInProcessTotal = 0;
  for (const o of inProcess) {
    const base = estimateOrderPrepMinutes(o.items);
    const started = new Date(o.startedAt ?? o.queuedAt ?? o.createdAt).getTime();
    const elapsed = Math.max(0, Math.floor((now - started) / 60000));
    const rem = Math.max(2, base - elapsed);
    remainingInProcessTotal += rem;
    map.set(o.id, {
      queuePosition: 0,
      ordersAhead: 0,
      etaMin: Math.max(1, rem - 1),
      etaMax: rem + 2,
    });
  }

  let cumulativeAhead = remainingInProcessTotal;
  queued.forEach((o, idx) => {
    const prep = estimateOrderPrepMinutes(o.items);
    const etaBase = cumulativeAhead + prep;
    const minVal = Math.max(3, Math.round(etaBase * 0.85));
    const maxVal = Math.max(minVal + 3, Math.round(etaBase * 1.15));
    map.set(o.id, {
      queuePosition: idx + 1,
      ordersAhead: inProcess.length + idx,
      etaMin: minVal,
      etaMax: maxVal,
    });
    cumulativeAhead += Math.max(3, Math.round(prep * 0.75));
  });

  return map;
}

export function attachQueueMeta(orders: OrderDTO[]): OrderDTO[] {
  const meta = computeQueueMetaMap(orders);
  return orders.map((o) => {
    const m = meta.get(o.id);
    if (!m) return o;
    return {
      ...o,
      queuePosition: m.queuePosition,
      ordersAhead: m.ordersAhead,
      etaMin: m.etaMin,
      etaMax: m.etaMax,
    };
  });
}

export function interpolateWarmMessage(
  template: string,
  vars: Record<string, string>
): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}
