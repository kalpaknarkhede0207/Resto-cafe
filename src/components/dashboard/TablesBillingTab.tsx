"use client";

import React from "react";
import { BellRing, Plus, QrCode, Receipt, Search, Users } from "lucide-react";
import type { FloorTableDTO, OrderDTO, SerializedSettings } from "@/lib/types";
import { formatMoney } from "@/lib/format";
import { QuickBillingWidget } from "./QuickBillingWidget";

interface TablesBillingTabProps {
  tables: FloorTableDTO[];
  orders: OrderDTO[];
  settings: SerializedSettings;
  onSelectTableForOrder: (table: FloorTableDTO) => void;
  onOpenBill: (order: OrderDTO) => void;
  onOpenQr: (table?: FloorTableDTO) => void;
  onAddTable: () => void;
  onNewOrder: () => void;
}

export function TablesBillingTab({
  tables,
  orders,
  settings,
  onSelectTableForOrder,
  onOpenBill,
  onOpenQr,
  onAddTable,
  onNewOrder,
}: TablesBillingTabProps) {
  const getTableOpenOrder = (tableId: string) =>
    orders.find(
      (o) =>
        o.tableId === tableId &&
        o.paymentStatus !== "PAID" &&
        o.paymentStatus !== "UDHAAR" &&
        o.status !== "CANCELLED"
    );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left: Clean Table Grid Cards (no floor map clutter) */}
      <div className="lg:col-span-8 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">Tables</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tap <strong>Order</strong> to search the menu directly for any table
            </p>
          </div>
          <button
            type="button"
            onClick={onAddTable}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-bold hover:border-[var(--accent)]"
          >
            <Plus className="h-4 w-4 text-[var(--accent)]" />
            Add Table
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {tables.map((t) => {
            const openOrder = getTableOpenOrder(t.id);
            const isAlert = Boolean(t.hasOpenWaiterCall || t.status === "BILL_REQUESTED");
            const isActive = t.status === "ORDERING" || t.status === "SEATED";
            return (
              <div
                key={t.id}
                className={`rounded-3xl card-surface p-4 flex flex-col justify-between gap-3 border-2 transition ${
                  isAlert
                    ? "border-[var(--status-urgent)]/60"
                    : isActive
                    ? "border-[var(--status-ok)]/50"
                    : "border-[var(--border-subtle)]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-extrabold">{t.code}</span>
                      {isAlert && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-urgent-bg)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--status-urgent)]">
                          <BellRing className="h-3 w-3" />
                          Alert
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {t.label} • <Users className="inline h-3 w-3" /> {t.seats}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      isAlert
                        ? "bg-[var(--status-urgent-bg)] text-[var(--status-urgent)]"
                        : t.status === "ORDERING"
                        ? "bg-[var(--status-ok-bg)] text-[var(--status-ok)]"
                        : t.status === "SEATED"
                        ? "bg-[var(--status-info-bg)] text-[var(--status-info)]"
                        : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                    }`}
                  >
                    {t.status === "EMPTY"
                      ? "Free"
                      : t.status === "ORDERING"
                      ? "Active"
                      : t.status === "SEATED"
                      ? "Seated"
                      : "Bill Req"}
                  </span>
                </div>

                {(t.unpaidTotal ?? 0) > 0 && (
                  <div className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-xs">
                    <span className="text-[var(--text-muted)]">Open bill</span>
                    <span className="font-mono font-extrabold tabular-nums">
                      {formatMoney(t.unpaidTotal ?? 0, settings.currencySymbol, settings.locale)}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectTableForOrder(t)}
                    className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold text-white transition active:scale-95"
                    style={{ background: "var(--accent)" }}
                  >
                    <Search className="h-3.5 w-3.5" />
                    Order
                  </button>
                  {openOrder && (
                    <button
                      type="button"
                      onClick={() => onOpenBill(openOrder)}
                      className="flex h-11 items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-bold hover:border-[var(--accent)]"
                    >
                      <Receipt className="h-3.5 w-3.5 text-[var(--accent)]" />
                      Bill
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenQr(t)}
                    title={`QR code for ${t.code}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)]"
                  >
                    <QrCode className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Open / Unpaid Bills */}
      <div className="lg:col-span-4">
        <QuickBillingWidget
          orders={orders}
          currency={settings.currencySymbol}
          locale={settings.locale}
          upiId={settings.upiId}
          onOpenBill={onOpenBill}
          onNewOrder={onNewOrder}
        />
      </div>
    </div>
  );
}
