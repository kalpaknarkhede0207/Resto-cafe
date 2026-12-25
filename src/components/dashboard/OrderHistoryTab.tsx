"use client";

import React, { useCallback, useEffect, useState } from "react";
import { MessageCircle, Printer, Receipt, Search, X } from "lucide-react";
import type { OrderDTO, SerializedSettings } from "@/lib/types";
import { formatMoney } from "@/lib/format";
import { formatQueueToken } from "@/lib/queue";
import { buildWhatsAppReceiptLink } from "@/lib/whatsapp";

interface OrderHistoryTabProps {
  settings: SerializedSettings;
  onPrintReceipt: (order: OrderDTO) => void;
}

export function OrderHistoryTab({ settings, onPrintReceipt }: OrderHistoryTabProps) {
  const [range, setRange] = useState<"today" | "7d" | "30d" | "all">("today");
  const [mode, setMode] = useState<"ALL" | "UPI" | "CASH" | "UDHAAR">("ALL");
  const [query, setQuery] = useState("");
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [waModalOrder, setWaModalOrder] = useState<OrderDTO | null>(null);
  const [waPhone, setWaPhone] = useState("");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ range, mode, q: query.trim() });
      const res = await fetch(`/api/orders/history?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setOrders(json.orders ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [range, mode, query]);

  useEffect(() => {
    const t = setTimeout(() => void loadHistory(), 180);
    return () => clearTimeout(t);
  }, [loadHistory]);

  const handleSendWhatsApp = (order: OrderDTO) => {
    const phone = order.customer?.phone;
    if (phone && phone.replace(/\D/g, "").length >= 10) {
      const url = buildWhatsAppReceiptLink({ phone, order, settings });
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    setWaPhone("");
    setWaModalOrder(order);
  };

  const confirmWaModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!waModalOrder || waPhone.replace(/\D/g, "").length < 10) return;
    const url = buildWhatsAppReceiptLink({
      phone: waPhone,
      order: waModalOrder,
      settings,
    });
    window.open(url, "_blank", "noopener,noreferrer");
    setWaModalOrder(null);
  };

  const totalSales = orders.reduce((s, o) => s + o.total, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight">Order History</h2>
          <p className="text-xs text-[var(--text-muted)] tabular-nums">
            {orders.length} processed orders • {formatMoney(totalSales, settings.currencySymbol, settings.locale)} total
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Q-#, Bill #, phone, table, dish..."
            className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-9 pr-3 text-xs outline-none focus:border-[var(--accent)]"
          />
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "today", label: "Today" },
              { id: "7d", label: "7 Days" },
              { id: "30d", label: "30 Days" },
              { id: "all", label: "All Time" },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`h-9 rounded-full border px-3.5 text-xs font-bold transition ${
                range === r.id
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(["ALL", "UPI", "CASH", "UDHAAR"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`h-9 rounded-full border px-3 text-xs font-bold transition ${
                mode === m
                  ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
              }`}
            >
              {m === "ALL" ? "All Modes" : m}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      <div className="space-y-2.5">
        {loading ? (
          <div className="rounded-3xl card-surface p-10 text-center text-xs text-[var(--text-muted)]">
            Loading processed orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-3xl card-surface p-10 text-center space-y-1">
            <Receipt className="mx-auto h-7 w-7 text-[var(--text-muted)]/60" />
            <p className="text-sm font-bold">No processed orders match this filter</p>
            <p className="text-xs text-[var(--text-muted)]">Try expanding the date range or clearing search.</p>
          </div>
        ) : (
          orders.map((order) => (
            <div
              key={order.id}
              className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl card-surface p-4"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {order.queueToken && (
                    <span className="rounded-lg bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-xs font-extrabold text-[var(--accent)]">
                      {formatQueueToken(order.queueToken)}
                    </span>
                  )}
                  <span className="font-mono text-xs font-extrabold">
                    Bill #{order.orderNumber}
                  </span>
                  <span className="rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-bold">
                    {order.table?.code ?? order.source}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      order.paymentStatus === "PAID"
                        ? "bg-[var(--status-ok-bg)] text-[var(--status-ok)]"
                        : "bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                    }`}
                  >
                    {order.paymentStatus}
                    {order.paymentMode ? ` • ${order.paymentMode}` : ""}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {new Date(order.deliveredAt ?? order.createdAt).toLocaleString(settings.locale, {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                <p className="text-xs text-[var(--text-primary)] font-semibold">
                  {order.customer?.name || order.guestName || "Walk-in guest"}
                  {order.customer?.phone && (
                    <span className="ml-2 font-mono text-[11px] font-normal text-[var(--text-muted)]">
                      {order.customer.phone}
                    </span>
                  )}
                </p>

                <p className="text-xs text-[var(--text-muted)] truncate">
                  {order.items.map((i) => `${i.quantity}× ${i.name}`).join(" • ")}
                </p>
              </div>

              <div className="flex items-center justify-between md:justify-end gap-2 shrink-0">
                <span className="font-mono text-base font-extrabold tabular-nums mr-2">
                  {formatMoney(order.total, settings.currencySymbol, settings.locale)}
                </span>
                <button
                  type="button"
                  onClick={() => onPrintReceipt(order)}
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-bold hover:border-[var(--accent)]"
                >
                  <Printer className="h-4 w-4" />
                  Print Bill
                </button>
                <button
                  type="button"
                  onClick={() => handleSendWhatsApp(order)}
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#16A34A] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#15803D]"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp Bill
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Quick Phone Prompt Modal when order has no saved phone */}
      {waModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={confirmWaModal}
            className="w-full max-w-sm rounded-3xl card-surface p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                Send Bill #{waModalOrder.orderNumber} on WhatsApp
              </h3>
              <button
                type="button"
                onClick={() => setWaModalOrder(null)}
                className="text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              No phone number is linked to this order yet. Enter the customer&apos;s WhatsApp number:
            </p>
            <input
              type="tel"
              required
              autoFocus
              placeholder="10-digit mobile number"
              value={waPhone}
              onChange={(e) => setWaPhone(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 font-mono text-sm font-bold"
            />
            <button
              type="submit"
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#16A34A] text-xs font-extrabold text-white"
            >
              <MessageCircle className="h-4 w-4" />
              Open WhatsApp with Bill
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
