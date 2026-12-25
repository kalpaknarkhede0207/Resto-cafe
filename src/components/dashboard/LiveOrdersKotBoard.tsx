"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  Play,
  Printer,
  QrCode,
  Receipt,
  Search,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import type { OrderDTO } from "@/lib/types";
import { formatElapsed, formatMoney, urgencyLevel } from "@/lib/format";
import { formatQueueToken, normalizeOrderStatus } from "@/lib/queue";

interface LiveOrdersKotBoardProps {
  orders: OrderDTO[];
  currency: string;
  locale: string;
  warnMinutes: number;
  urgentMinutes: number;
  autoPromoteQueue: boolean;
  tick: number;
  onDeliver: (order: OrderDTO) => void;
  onStartNow: (orderId: string) => void;
  onVerifyPayment: (orderId: string) => void;
  onPrintKot: (order: OrderDTO) => void;
  onOpenBill: (order: OrderDTO) => void;
}

function PaymentBadge({
  order,
  onVerify,
}: {
  order: OrderDTO;
  onVerify: (id: string) => void;
}) {
  if (order.paymentStatus === "PAID") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-ok-bg)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--status-ok)] whitespace-nowrap">
        <ShieldCheck className="h-3 w-3" />
        Paid • {order.paymentMode || "UPI"}
      </span>
    );
  }
  if (order.paymentStatus === "UDHAAR") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-warn-bg)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--status-warn)] whitespace-nowrap">
        <Wallet className="h-3 w-3" />
        Udhaar
      </span>
    );
  }
  const label =
    order.paymentStatus === "PENDING_VERIFY"
      ? `Verify UPI${order.utrRef ? ` #${order.utrRef}` : ""}`
      : order.paymentStatus === "CASH_PENDING"
      ? "Cash Pending"
      : "Unpaid";
  return (
    <button
      type="button"
      onClick={() => onVerify(order.id)}
      title="Tap to confirm payment received"
      className="inline-flex items-center gap-1 rounded-full border border-[var(--status-warn)]/40 bg-[var(--status-warn-bg)] px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--status-warn)] transition hover:bg-[var(--status-ok-bg)] hover:text-[var(--status-ok)] hover:border-[var(--status-ok)]/40 whitespace-nowrap"
    >
      <CheckCircle2 className="h-3 w-3" />
      {label}
    </button>
  );
}

export function LiveOrdersKotBoard({
  orders,
  currency,
  locale,
  warnMinutes,
  urgentMinutes,
  autoPromoteQueue,
  tick: _tick,
  onDeliver,
  onStartNow,
  onVerifyPayment,
  onPrintKot,
  onOpenBill,
}: LiveOrdersKotBoardProps) {
  void _tick;
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const matches = (o: OrderDTO) => {
    if (!q) return true;
    return (
      formatQueueToken(o.queueToken).toLowerCase().includes(q) ||
      String(o.orderNumber).includes(q) ||
      o.table?.code.toLowerCase().includes(q) ||
      (o.guestName ?? "").toLowerCase().includes(q) ||
      (o.utrRef ?? "").toLowerCase().includes(q)
    );
  };

  const inProcess = orders
    .filter((o) => normalizeOrderStatus(o.status) === "IN_PROCESS")
    .filter(matches)
    .sort((a, b) => new Date(a.startedAt ?? a.createdAt).getTime() - new Date(b.startedAt ?? b.createdAt).getTime());

  const queued = orders
    .filter((o) => normalizeOrderStatus(o.status) === "QUEUED")
    .filter(matches)
    .sort((a, b) => new Date(a.queuedAt ?? a.createdAt).getTime() - new Date(b.queuedAt ?? b.createdAt).getTime());

  const deliveredCount = orders.filter((o) => normalizeOrderStatus(o.status) === "DELIVERED").length;

  return (
    <section className="flex flex-col rounded-3xl card-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--status-warn-bg)] text-[var(--status-warn)]">
            <Flame className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold tracking-tight truncate">
              Live Queue & Kitchen KOT
            </h2>
            <p className="text-[11px] text-[var(--text-muted)] tabular-nums truncate">
              {inProcess.length} processing • {queued.length} queued
              {autoPromoteQueue ? " • Auto-next ON" : " • Manual queue"}
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-44">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter Q-# / table / UTR..."
            className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pl-8 pr-2.5 text-xs outline-none focus:border-[var(--accent)]"
          />
        </div>
      </div>

      {/* Two-Zone Solo-Owner Console: NOW PROCESSING Spotlight + FIFO QUEUE */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        {/* LEFT: NOW PROCESSING */}
        <div className="md:col-span-6 flex flex-col gap-2">
          <div className="flex items-center justify-between px-0.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
              <ChefHat className="h-3.5 w-3.5" />
              Now Processing
            </span>
            <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[var(--accent)]">
              {inProcess.length}
            </span>
          </div>

          <div className="space-y-2.5 max-h-[310px] overflow-y-auto pr-0.5">
            <AnimatePresence mode="popLayout" initial={false}>
              {inProcess.length === 0 ? (
                <div className="flex h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 text-center">
                  <ChefHat className="h-7 w-7 text-[var(--text-muted)]/60 mb-2" />
                  <p className="text-xs font-bold text-[var(--text-muted)]">No order processing</p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Tap &ldquo;Start Now&rdquo; on any queued order or wait for a guest QR order.
                  </p>
                </div>
              ) : (
                inProcess.map((order) => {
                  const urg = urgencyLevel(order.startedAt ?? order.createdAt, warnMinutes, urgentMinutes);
                  const timerClass =
                    urg === "urgent"
                      ? "bg-[var(--status-urgent-bg)] text-[var(--status-urgent)]"
                      : urg === "warn"
                      ? "bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                      : "bg-[var(--status-ok-bg)] text-[var(--status-ok)]";

                  return (
                    <motion.div
                      key={order.id}
                      layout="position"
                      initial={{ opacity: 0, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="rounded-2xl border-2 border-[var(--accent)] bg-[var(--accent-soft)]/50 p-3 shadow-sm space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className="rounded-lg px-2 py-0.5 font-mono text-xs font-extrabold text-white"
                              style={{ background: "var(--accent)" }}
                            >
                              {formatQueueToken(order.queueToken)}
                            </span>
                            <span className="rounded-md bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-extrabold">
                              {order.table?.code ?? order.source}
                            </span>
                            {order.source === "QR" && (
                              <QrCode className="h-3.5 w-3.5 text-[var(--accent)]" />
                            )}
                          </div>
                          <p className="text-[11px] font-semibold text-[var(--text-muted)] truncate mt-1">
                            {order.guestName || order.customer?.name || `#${order.orderNumber}`}
                          </p>
                        </div>

                        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${timerClass}`}>
                          <Clock className="h-2.5 w-2.5" />
                          {formatElapsed(order.startedAt ?? order.createdAt)}
                        </span>
                      </div>

                      {/* Items */}
                      <ul className="space-y-1 rounded-xl bg-[var(--bg-surface)]/85 border border-[var(--border-subtle)] p-2.5">
                        {order.items.map((item) => (
                          <li key={item.id} className="flex justify-between gap-2 text-xs">
                            <span className="truncate">
                              <strong className="font-mono text-[var(--accent)]">{item.quantity}×</strong>{" "}
                              {item.name}
                            </span>
                          </li>
                        ))}
                      </ul>

                      {order.notes && (
                        <p className="rounded-lg bg-[var(--status-warn-bg)] px-2.5 py-1 text-[10px] font-semibold text-[var(--status-warn)]">
                          Note: {order.notes}
                        </p>
                      )}

                      {/* Payment Verify + Utilities */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <PaymentBadge order={order} onVerify={onVerifyPayment} />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onPrintKot(order)}
                            title="Print KOT"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenBill(order)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono text-[11px] font-bold tabular-nums"
                          >
                            <Receipt className="h-3 w-3 text-[var(--accent)]" />
                            {formatMoney(order.total, currency, locale)}
                          </button>
                        </div>
                      </div>

                      {/* Giant Touch-First Primary Action */}
                      <button
                        type="button"
                        onClick={() => onDeliver(order)}
                        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] px-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#166534] active:scale-[0.98]"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {queued.length > 0 && autoPromoteQueue
                          ? `Mark Delivered → Start ${formatQueueToken(queued[0].queueToken)}`
                          : "Mark Delivered to Table"}
                      </button>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* RIGHT: FIFO UP NEXT QUEUE */}
        <div className="md:col-span-6 flex flex-col gap-2">
          <div className="flex items-center justify-between px-0.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              <Clock className="h-3.5 w-3.5" />
              Up Next (FIFO Queue)
            </span>
            <span className="rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-0.5 font-mono text-[10px] font-bold">
              {queued.length} waiting
            </span>
          </div>

          <div className="space-y-2 max-h-[310px] overflow-y-auto pr-0.5">
            {queued.length === 0 ? (
              <div className="flex h-[220px] items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 text-center text-xs text-[var(--text-muted)]">
                Queue is empty — guests joining via QR will appear here in order.
              </div>
            ) : (
              queued.map((order, idx) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[var(--text-muted)]">
                        #{idx + 1}
                      </span>
                      <span className="font-mono text-xs font-extrabold whitespace-nowrap">
                        {formatQueueToken(order.queueToken)}
                      </span>
                      <span className="rounded-md bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-bold">
                        {order.table?.code ?? order.source}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)] truncate">
                        {order.guestName || order.customer?.name || `#${order.orderNumber}`}
                      </span>
                    </div>

                    <span className="shrink-0 font-mono text-[10px] font-bold text-[var(--accent)] tabular-nums whitespace-nowrap">
                      ~{order.etaMin ?? 5}–{order.etaMax ?? 9}m
                    </span>
                  </div>

                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {order.items.map((i) => `${i.quantity}× ${i.name}`).join(" • ")}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <PaymentBadge order={order} onVerify={onVerifyPayment} />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onPrintKot(order)}
                        title="Print KOT"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartNow(order.id)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-extrabold text-white transition active:scale-95 whitespace-nowrap"
                        style={{ background: "var(--accent)" }}
                      >
                        <Play className="h-3 w-3 fill-white" />
                        Start Now
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between text-[11px] text-[var(--text-muted)] border-t border-dashed border-[var(--border-subtle)] pt-2">
        <span>Click &ldquo;Verify UPI&rdquo; anytime to confirm guest payments</span>
        <span className="font-mono font-semibold tabular-nums">
          Delivered today: {deliveredCount}
        </span>
      </div>
    </section>
  );
}
