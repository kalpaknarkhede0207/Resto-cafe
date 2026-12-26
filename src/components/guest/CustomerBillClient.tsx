"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { formatQueueToken } from "@/lib/queue";
import { escapeHtml, sanitizeFilenameSegment } from "@/lib/security";

interface BillProps {
  tableCode: string;
  order: {
    id: string;
    orderNumber: number;
    kotNumber: number;
    queueToken: number | null;
    status: string;
    paymentStatus: string;
    paymentMode: string | null;
    utrRef: string | null;
    guestName: string | null;
    subtotal: number;
    discountAmt: number;
    taxAmt: number;
    tipAmt: number;
    total: number;
    createdAt: string;
    table: { code: string; label: string } | null;
    items: { id: string; name: string; quantity: number; unitPrice: number; lineTotal: number }[];
  };
  restaurant: {
    name: string;
    tagline: string;
    monogram: string;
    currencySymbol: string;
    locale: string;
    gstEnabled: boolean;
    gstPercent: number;
    gstin: string | null;
    upiId: string;
    receiptFooter: string;
  };
}

export function CustomerBillClient({ tableCode, order, restaurant }: BillProps) {
  const c = restaurant.currencySymbol;
  const loc = restaurant.locale;
  const token = formatQueueToken(order.queueToken);
  const halfGst = restaurant.gstPercent / 2;

  const downloadReceiptFile = () => {
    const safeName = escapeHtml(restaurant.name);
    const safeTagline = escapeHtml(restaurant.tagline);
    const safeGstin = escapeHtml(restaurant.gstin);
    const safeFooter = escapeHtml(restaurant.receiptFooter);
    const safeTable = escapeHtml(order.table?.code ?? tableCode);
    const safeGuest = escapeHtml(order.guestName);
    const safeToken = escapeHtml(token);
    const safeDate = escapeHtml(new Date(order.createdAt).toLocaleString(loc));
    const safePayStatus = escapeHtml(order.paymentStatus);
    const safePayMode = escapeHtml(order.paymentMode);
    const safeUtr = escapeHtml(order.utrRef);

    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Bill #${order.orderNumber} - ${safeName}</title>
<style>
  body{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;max-width:380px;margin:24px auto;padding:20px;border:1px dashed #999;color:#111}
  h1{font-size:18px;margin:0;text-align:center}
  .muted{font-size:11px;color:#555;text-align:center;margin:4px 0}
  .line{border-top:1px dashed #999;margin:12px 0}
  table{width:100%;border-collapse:collapse;font-size:12px}
  th,td{padding:5px 0;text-align:left}
  .r{text-align:right}
  .tot{font-size:15px;font-weight:700}
</style>
</head>
<body>
  <h1>${safeName}</h1>
  <p class="muted">${safeTagline}</p>
  ${restaurant.gstin ? `<p class="muted">GSTIN: ${safeGstin}</p>` : ""}
  <div class="line"></div>
  <p style="font-size:12px;margin:2px 0"><strong>Tax Invoice #${order.orderNumber}</strong>${order.queueToken ? ` (${safeToken})` : ""}</p>
  <p style="font-size:11px;color:#555;margin:2px 0">Table: ${safeTable} • ${safeDate}</p>
  ${order.guestName ? `<p style="font-size:11px;color:#555;margin:2px 0">Guest: ${safeGuest}</p>` : ""}
  <div class="line"></div>
  <table>
    <thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Amt</th></tr></thead>
    <tbody>
      ${order.items.map((i) => `<tr><td>${escapeHtml(i.name)}</td><td class="r">${i.quantity}</td><td class="r">${escapeHtml(formatMoney(i.lineTotal, c, loc))}</td></tr>`).join("")}
    </tbody>
  </table>
  <div class="line"></div>
  <table>
    <tr><td>Subtotal</td><td class="r">${escapeHtml(formatMoney(order.subtotal, c, loc))}</td></tr>
    ${order.discountAmt > 0 ? `<tr><td>Discount</td><td class="r">-${escapeHtml(formatMoney(order.discountAmt, c, loc))}</td></tr>` : ""}
    ${restaurant.gstEnabled ? `<tr><td>CGST (${halfGst.toFixed(1)}%)</td><td class="r">${escapeHtml(formatMoney(order.taxAmt / 2, c, loc))}</td></tr><tr><td>SGST (${halfGst.toFixed(1)}%)</td><td class="r">${escapeHtml(formatMoney(order.taxAmt / 2, c, loc))}</td></tr>` : ""}
    ${order.tipAmt > 0 ? `<tr><td>Tip</td><td class="r">${escapeHtml(formatMoney(order.tipAmt, c, loc))}</td></tr>` : ""}
    <tr class="tot"><td>GRAND TOTAL</td><td class="r">${escapeHtml(formatMoney(order.total, c, loc))}</td></tr>
  </table>
  <div class="line"></div>
  <p class="muted">Payment: <strong>${safePayStatus}${order.paymentMode ? ` (${safePayMode})` : ""}</strong>${order.utrRef ? ` • Ref #${safeUtr}` : ""}</p>
  <p class="muted">${safeFooter}</p>
</body>
</html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Bill-${order.orderNumber}-${sanitizeFilenameSegment(restaurant.name)}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] p-4 pb-12">
      <div className="mx-auto max-w-md space-y-4">
        <div className="no-print flex items-center justify-between gap-2">
          <Link
            href={`/t/${encodeURIComponent(tableCode)}/order/${order.id}`}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-bold"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={downloadReceiptFile}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-bold"
            >
              <Download className="h-4 w-4 text-[var(--accent)]" />
              Save Copy
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold text-white"
              style={{ background: "var(--accent)" }}
            >
              <Printer className="h-4 w-4" />
              Save PDF / Print
            </button>
          </div>
        </div>

        {/* Clean Printable Tax Invoice */}
        <article className="rounded-3xl bg-white p-6 text-[#1C1917] shadow-lg border border-neutral-200 font-mono text-xs">
          <div className="text-center border-b border-dashed border-neutral-300 pb-4">
            <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1C1917] text-xs font-extrabold text-white">
              {restaurant.monogram}
            </div>
            <h1 className="font-sans text-lg font-extrabold tracking-tight">{restaurant.name}</h1>
            <p className="text-[11px] text-neutral-500">{restaurant.tagline}</p>
            {restaurant.gstin && (
              <p className="mt-1 text-[10px] font-bold text-neutral-600">
                GSTIN: {restaurant.gstin}
              </p>
            )}
          </div>

          <div className="py-3 border-b border-dashed border-neutral-300 space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="text-neutral-500">Tax Invoice</span>
              <strong>#{order.orderNumber}{order.queueToken ? ` (${token})` : ""}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Table / Source</span>
              <strong>{order.table?.code ?? tableCode}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Date &amp; Time</span>
              <span>
                {new Date(order.createdAt).toLocaleString(loc, {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
            {order.guestName && (
              <div className="flex justify-between">
                <span className="text-neutral-500">Guest</span>
                <span>{order.guestName}</span>
              </div>
            )}
          </div>

          <table className="w-full my-3">
            <thead>
              <tr className="border-b border-dashed border-neutral-300 text-[10px] uppercase text-neutral-500">
                <th className="py-1.5 text-left">Item</th>
                <th className="py-1.5 text-right w-10">Qty</th>
                <th className="py-1.5 text-right w-20">Amount</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id} className="border-b border-dotted border-neutral-200 last:border-0">
                  <td className="py-2 pr-2">
                    <div className="font-semibold">{item.name}</div>
                    <div className="text-[10px] text-neutral-500">
                      @ {formatMoney(item.unitPrice, c, loc)}
                    </div>
                  </td>
                  <td className="py-2 text-right font-bold">{item.quantity}</td>
                  <td className="py-2 text-right font-bold">
                    {formatMoney(item.lineTotal, c, loc)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="border-t border-dashed border-neutral-300 pt-3 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-neutral-600">Subtotal</span>
              <span>{formatMoney(order.subtotal, c, loc)}</span>
            </div>
            {order.discountAmt > 0 && (
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>Discount</span>
                <span>-{formatMoney(order.discountAmt, c, loc)}</span>
              </div>
            )}
            {restaurant.gstEnabled && (
              <>
                <div className="flex justify-between text-neutral-600">
                  <span>CGST ({halfGst.toFixed(1)}%)</span>
                  <span>{formatMoney(order.taxAmt / 2, c, loc)}</span>
                </div>
                <div className="flex justify-between text-neutral-600">
                  <span>SGST ({halfGst.toFixed(1)}%)</span>
                  <span>{formatMoney(order.taxAmt / 2, c, loc)}</span>
                </div>
              </>
            )}
            {order.tipAmt > 0 && (
              <div className="flex justify-between text-neutral-600">
                <span>Tip</span>
                <span>{formatMoney(order.tipAmt, c, loc)}</span>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-neutral-900 pt-2 text-base font-extrabold">
              <span>TOTAL</span>
              <span>{formatMoney(order.total, c, loc)}</span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-dashed border-neutral-300 text-center space-y-1">
            <p className="text-[11px] font-bold">
              Payment: {order.paymentStatus}
              {order.paymentMode ? ` (${order.paymentMode})` : ""}
              {order.utrRef ? ` • Ref #${order.utrRef}` : ""}
            </p>
            <p className="text-[10px] text-neutral-500">{restaurant.receiptFooter}</p>
          </div>
        </article>
      </div>
    </div>
  );
}
