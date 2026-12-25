"use client";

import React from "react";
import { Banknote, QrCode, Receipt, ArrowUpRight, Plus } from "lucide-react";
import type { OrderDTO } from "@/lib/types";
import { formatMoney } from "@/lib/format";
import { formatQueueToken } from "@/lib/queue";

interface QuickBillingWidgetProps {
  orders: OrderDTO[];
  currency: string;
  locale: string;
  upiId: string;
  onOpenBill: (order: OrderDTO) => void;
  onNewOrder: () => void;
}

export function QuickBillingWidget({
  orders,
  currency,
  locale,
  upiId,
  onOpenBill,
  onNewOrder,
}: QuickBillingWidgetProps) {
  const unpaid = orders.filter(
    (o) =>
      o.paymentStatus !== "PAID" &&
      o.paymentStatus !== "UDHAAR" &&
      o.status !== "CANCELLED"
  );
  const totalUnpaid = unpaid.reduce((s, o) => s + o.total, 0);

  return (
    <section className="flex flex-col rounded-3xl card-surface p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--status-ok-bg)] text-[var(--status-ok)]">
            <Receipt className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold tracking-tight">Open Bills (Cash / UPI)</h2>
            <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {unpaid.length} open bills • {formatMoney(totalUnpaid, currency, locale)} due
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onNewOrder}
          className="inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-bold text-white transition active:scale-95"
          style={{ background: "var(--accent)" }}
        >
          <Plus className="h-3.5 w-3.5" />
          New
        </button>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto max-h-[260px] pr-0.5">
        {unpaid.length === 0 ? (
          <div className="flex h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] p-4 text-center">
            <p className="text-xs font-semibold text-[var(--text-muted)]">All bills settled!</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Tap &ldquo;New&rdquo; for walk-in/takeaway.</p>
          </div>
        ) : (
          unpaid.map((order) => (
            <button
              key={order.id}
              type="button"
              onClick={() => onOpenBill(order)}
              className="group flex w-full min-h-[60px] items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-left transition hover:border-[var(--accent)]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-extrabold">
                    {order.queueToken ? formatQueueToken(order.queueToken) : order.table?.code ?? order.source}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {order.table?.code ?? `#${order.orderNumber}`}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      order.paymentStatus === "PENDING_VERIFY"
                        ? "bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                        : "bg-[var(--bg-surface)] text-[var(--text-muted)]"
                    }`}
                  >
                    {order.paymentStatus === "PENDING_VERIFY"
                      ? `Verify${order.utrRef ? ` #${order.utrRef}` : ""}`
                      : order.paymentStatus === "CASH_PENDING"
                      ? "Cash Due"
                      : order.status}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                  {order.items.length} {order.items.length === 1 ? "item" : "items"} • {order.guestName || order.customer?.name || "Walk-in"}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-sm font-extrabold tabular-nums">
                  {formatMoney(order.total, currency, locale)}
                </span>
                <ArrowUpRight className="h-4 w-4 text-[var(--text-muted)] group-hover:text-[var(--accent)]" />
              </div>
            </button>
          ))
        )}
      </div>

      <div className="mt-3 flex items-center justify-between rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5 font-medium truncate">
          <QrCode className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
          UPI: <span className="font-mono text-[var(--text-primary)] truncate">{upiId}</span>
        </span>
        <span className="inline-flex items-center gap-1 shrink-0 font-semibold text-[var(--status-ok)]">
          <Banknote className="h-3.5 w-3.5" />
          GST Ready
        </span>
      </div>
    </section>
  );
}
