import type { OrderDTO, SerializedSettings } from "./types";
import { formatMoney } from "./format";
import { formatQueueToken } from "./queue";

export function normalizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppLink(params: {
  phone: string;
  template: string;
  vars: Record<string, string>;
}): string {
  const normalized = normalizePhoneForWhatsApp(params.phone);
  let text = params.template;
  for (const [k, v] of Object.entries(params.vars)) {
    text = text.replaceAll(`{${k}}`, v);
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function buildWhatsAppReceiptLink(params: {
  phone: string;
  order: OrderDTO;
  settings: SerializedSettings;
}): string {
  const { order, settings } = params;
  const c = settings.currencySymbol;
  const loc = settings.locale;
  const tokenPart = order.queueToken ? ` (${formatQueueToken(order.queueToken)})` : "";
  const tablePart = order.table ? `Table ${order.table.code}` : order.source;

  const lines = order.items.map(
    (i) => `${i.quantity}x ${i.name} - ${formatMoney(i.lineTotal, c, loc)}`
  );

  const parts = [
    `*${settings.name}*`,
    `Bill #${order.orderNumber}${tokenPart} • ${tablePart}`,
    new Date(order.createdAt).toLocaleString(loc, {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }),
    `-------------------------`,
    ...lines,
    `-------------------------`,
    `Subtotal: ${formatMoney(order.subtotal, c, loc)}`,
    ...(order.discountAmt > 0
      ? [`Discount: -${formatMoney(order.discountAmt, c, loc)}`]
      : []),
    ...(settings.gstEnabled
      ? [`GST (${settings.gstPercent}%): ${formatMoney(order.taxAmt, c, loc)}`]
      : []),
    ...(order.tipAmt > 0 ? [`Tip: ${formatMoney(order.tipAmt, c, loc)}`] : []),
    `*Total: ${formatMoney(order.total, c, loc)}*`,
    `Payment: ${order.paymentStatus}${order.paymentMode ? ` (${order.paymentMode})` : ""}`,
    ``,
    settings.receiptFooter || "Thank you for visiting!",
  ];

  const normalized = normalizePhoneForWhatsApp(params.phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(parts.join("\n"))}`;
}
