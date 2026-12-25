import type { ModifierGroup, ModifierOption } from "./types";

export function formatMoney(amount: number, currency = "₹", locale = "en-IN"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    const formatted = new Intl.NumberFormat(locale, {
      minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(safe);
    return `${currency}${formatted}`;
  } catch {
    return `${currency}${safe.toFixed(safe % 1 === 0 ? 0 : 2)}`;
  }
}

export function elapsedMinutes(isoDate: string | Date): number {
  const ts = typeof isoDate === "string" ? new Date(isoDate).getTime() : isoDate.getTime();
  return Math.max(0, Math.floor((Date.now() - ts) / 60000));
}

export function formatElapsed(isoDate: string | Date): string {
  const ts = typeof isoDate === "string" ? new Date(isoDate).getTime() : isoDate.getTime();
  const totalSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${mins % 60}m`;
  }
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function urgencyLevel(
  isoDate: string | Date,
  warnMinutes = 10,
  urgentMinutes = 18
): "ok" | "warn" | "urgent" {
  const m = elapsedMinutes(isoDate);
  if (m >= urgentMinutes) return "urgent";
  if (m >= warnMinutes) return "warn";
  return "ok";
}

export function parseModifiers(json: string | null | undefined): ModifierGroup[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseSelectedModifiers(json: string | null | undefined): ModifierOption[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function isBirthdaySoon(birthdayIso: string | null | undefined, withinDays = 7): {
  soon: boolean;
  daysUntil: number | null;
  label: string;
} {
  if (!birthdayIso) return { soon: false, daysUntil: null, label: "" };
  const b = new Date(birthdayIso);
  if (Number.isNaN(b.getTime())) return { soon: false, daysUntil: null, label: "" };

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(today.getFullYear(), b.getMonth(), b.getDate());
  if (next < today) {
    next = new Date(today.getFullYear() + 1, b.getMonth(), b.getDate());
  }
  const diffDays = Math.round((next.getTime() - today.getTime()) / 86400000);
  const label =
    diffDays === 0 ? "Today!" : diffDays === 1 ? "Tomorrow" : `In ${diffDays}d`;
  return { soon: diffDays <= withinDays, daysUntil: diffDays, label };
}

export function calculateBillTotals(params: {
  subtotal: number;
  discountAmt: number;
  gstEnabled: boolean;
  gstPercent: number;
  tipAmt?: number;
}) {
  const safeSubtotal = Math.max(0, params.subtotal);
  const safeDiscount = Math.min(safeSubtotal, Math.max(0, params.discountAmt));
  const taxable = safeSubtotal - safeDiscount;
  const taxAmt = params.gstEnabled ? Number(((taxable * params.gstPercent) / 100).toFixed(2)) : 0;
  const tipAmt = Math.max(0, params.tipAmt ?? 0);
  const total = Math.round((taxable + taxAmt + tipAmt) * 100) / 100;
  return {
    subtotal: Number(safeSubtotal.toFixed(2)),
    discountAmt: Number(safeDiscount.toFixed(2)),
    taxAmt,
    tipAmt: Number(tipAmt.toFixed(2)),
    total,
  };
}

export function formatBirthdayShort(birthdayIso: string | null | undefined): string {
  if (!birthdayIso) return "";
  const b = new Date(birthdayIso);
  if (Number.isNaN(b.getTime())) return "";
  return b.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function birthdayDateFromDayMonth(
  day: number | null | undefined,
  month: number | null | undefined
): Date | null {
  if (!day || !month) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  // Year 2000 supports Feb 29 cleanly and keeps birth year private
  return new Date(Date.UTC(2000, month - 1, day, 12, 0, 0));
}

export function escapeCsvCell(value: unknown): string {
  const s = value == null ? "" : String(value);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}
