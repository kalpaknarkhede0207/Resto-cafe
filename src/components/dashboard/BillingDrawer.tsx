"use client";

import React, { useEffect, useState } from "react";
import { Award, Banknote, CheckCircle2, Printer, QrCode, Split, Wallet } from "lucide-react";
import type { CustomerDTO, FloorTableDTO, OfferConfigDTO, OrderDTO, SerializedSettings } from "@/lib/types";
import { DrawerSheet } from "@/components/ui/DrawerSheet";
import { BirthdayPicker } from "@/components/ui/BirthdayPicker";
import { calculateBillTotals, formatMoney } from "@/lib/format";
import { computeEqualSplitShares } from "@/lib/split-bill";
import { buildUpiUri } from "@/lib/upi";

interface BillingDrawerProps {
  order: OrderDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: SerializedSettings;
  offer: OfferConfigDTO;
  customers: CustomerDTO[];
  tables?: FloorTableDTO[];
  onRefresh?: () => void;
  onSettled: (settledOrder: OrderDTO) => void;
  onPrintReceipt: (order: OrderDTO) => void;
}

export function BillingDrawer({
  order,
  open,
  onOpenChange,
  settings,
  offer,
  customers,
  tables = [],
  onRefresh,
  onSettled,
  onPrintReceipt,
}: BillingDrawerProps) {
  const [mode, setMode] = useState<"CASH" | "UPI" | "SPLIT" | "UDHAAR">("UPI");
  const [discountAmt, setDiscountAmt] = useState(0);
  const [tipAmt, setTipAmt] = useState(0);
  const [cashPart, setCashPart] = useState(0);
  const [customerId, setCustomerId] = useState<string>("");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [bdayDay, setBdayDay] = useState("");
  const [bdayMonth, setBdayMonth] = useState("");
  const [awardStamp, setAwardStamp] = useState(true);
  const [redeemStamp, setRedeemStamp] = useState(false);
  const [qrUrl, setQrUrl] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [targetTableId, setTargetTableId] = useState("");
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitMode, setSplitMode] = useState<"ITEMS" | "EQUAL">("EQUAL");
  const [equalWays, setEqualWays] = useState(2);
  const [splitQty, setSplitQty] = useState<Record<string, number>>({});
  const [splitCopied, setSplitCopied] = useState(false);

  const handleTransfer = async () => {
    if (!order || !targetTableId || targetTableId === order.tableId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${order.id}/transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetTableId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not move table");
        return;
      }
      onRefresh?.();
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  const handleItemSplit = async () => {
    if (!order) return;
    const items = Object.entries(splitQty)
      .filter(([, q]) => q > 0)
      .map(([orderItemId, quantity]) => ({ orderItemId, quantity }));
    if (items.length === 0) {
      setError("Select at least 1 item to split off.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${order.id}/split`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "ITEMS", items }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not split bill");
        return;
      }
      setSplitQty({});
      setSplitOpen(false);
      onRefresh?.();
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (order) {
      setDiscountAmt(order.discountAmt);
      setTipAmt(order.tipAmt);
      setCustomerId(order.customerId ?? "");
      setMode("UPI");
      setCashPart(Math.round(order.total / 2));
      setRedeemStamp(false);
      setAwardStamp(true);
      setError(null);
      setNewName("");
      setNewPhone("");
      setBdayDay("");
      setBdayMonth("");
    }
  }, [order]);

  const totals = calculateBillTotals({
    subtotal: order?.subtotal ?? 0,
    discountAmt,
    gstEnabled: settings.gstEnabled,
    gstPercent: settings.gstPercent,
    tipAmt,
  });

  const upiAmount = mode === "SPLIT" ? Math.max(0, totals.total - cashPart) : totals.total;

  useEffect(() => {
    if (!open || !order || (mode !== "UPI" && mode !== "SPLIT") || upiAmount <= 0) {
      setQrUrl("");
      return;
    }
    const uri = buildUpiUri({
      upiId: settings.upiId,
      payeeName: settings.upiPayeeName || settings.name,
      amount: upiAmount,
      note: `Bill #${order.orderNumber}`,
    });
    let cancelled = false;
    fetch(`/api/qr?data=${encodeURIComponent(uri)}&size=240`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d.dataUrl) setQrUrl(d.dataUrl);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, order, mode, upiAmount, settings.upiId, settings.upiPayeeName, settings.name]);

  if (!order) return null;

  const selectedCustomer = customers.find((c) => c.id === customerId) ?? null;
  const canRedeem = Boolean(selectedCustomer && offer.stampEnabled && selectedCustomer.stamps >= offer.stampTarget);

  const applyActiveOffer = () => {
    if (!order) return;
    const d =
      offer.discountType === "PERCENT"
        ? Number(((order.subtotal * offer.discountValue) / 100).toFixed(2))
        : Math.min(order.subtotal, offer.discountValue);
    setDiscountAmt(d);
  };

  const handleSettle = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${order.id}/settle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMode: mode,
          cashPaid: mode === "SPLIT" ? cashPart : undefined,
          discountAmt,
          tipAmt,
          customerId: customerId || null,
          customerName: newName || undefined,
          customerPhone: newPhone || undefined,
          birthdayDay: bdayDay ? Number(bdayDay) : null,
          birthdayMonth: bdayMonth ? Number(bdayMonth) : null,
          awardStamp,
          redeemStamp: canRedeem && redeemStamp,
          freeTable: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not settle bill");
        return;
      }
      onSettled(data.order);
      onOpenChange(false);
    } catch {
      setError("Network error while settling bill");
    } finally {
      setBusy(false);
    }
  };

  return (
    <DrawerSheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Bill #${order.orderNumber} ${order.table ? `• ${order.table.code}` : `• ${order.source}`}`}
      description={`KOT #${order.kotNumber} • ${order.guestName || order.customer?.name || "Walk-in guest"}`}
      headerRight={
        <button
          type="button"
          onClick={() => onPrintReceipt(order)}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-bold"
        >
          <Printer className="h-4 w-4" />
          Print
        </button>
      }
    >
      <div className="space-y-4">
        {/* Line items */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Order Summary ({order.items.length} {order.items.length === 1 ? "item" : "items"})
          </p>
          <ul className="space-y-1.5">
            {order.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-2 text-xs">
                <span>
                  <strong className="font-mono text-[var(--accent)]">{item.quantity}×</strong>{" "}
                  {item.name}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatMoney(item.lineTotal, settings.currencySymbol, settings.locale)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-3 pt-3 border-t border-dashed border-[var(--border-strong)] space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Subtotal</span>
              <span className="font-mono tabular-nums">
                {formatMoney(totals.subtotal, settings.currencySymbol, settings.locale)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[var(--text-muted)]">Discount</span>
                {offer.isActive && (
                  <button
                    type="button"
                    onClick={applyActiveOffer}
                    className="rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent)]"
                  >
                    Apply {offer.discountType === "PERCENT" ? `${offer.discountValue}%` : formatMoney(offer.discountValue, settings.currencySymbol)}
                  </button>
                )}
              </div>
              <input
                type="number"
                min={0}
                value={discountAmt}
                onChange={(e) => setDiscountAmt(Math.max(0, Number(e.target.value) || 0))}
                className="h-8 w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-right font-mono text-xs tabular-nums"
              />
            </div>

            {settings.gstEnabled && (
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">
                  GST ({settings.gstPercent}% — CGST {(settings.gstPercent / 2).toFixed(1)}% + SGST {(settings.gstPercent / 2).toFixed(1)}%)
                </span>
                <span className="font-mono tabular-nums">
                  {formatMoney(totals.taxAmt, settings.currencySymbol, settings.locale)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-muted)]">Tip</span>
              <input
                type="number"
                min={0}
                value={tipAmt}
                onChange={(e) => setTipAmt(Math.max(0, Number(e.target.value) || 0))}
                className="h-8 w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-right font-mono text-xs tabular-nums"
              />
            </div>

            <div className="flex justify-between pt-2 border-t border-[var(--border-strong)] text-base font-extrabold">
              <span>Grand Total</span>
              <span className="font-mono tabular-nums text-[var(--accent)]">
                {formatMoney(totals.total, settings.currencySymbol, settings.locale)}
              </span>
            </div>
          </div>
        </div>

        {/* Payment Mode Touch Selector */}
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Payment Method
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: "UPI", label: "UPI QR", icon: <QrCode className="h-4 w-4" /> },
                { id: "CASH", label: "Cash", icon: <Banknote className="h-4 w-4" /> },
                { id: "SPLIT", label: "Split", icon: <Split className="h-4 w-4" /> },
                { id: "UDHAAR", label: "Udhaar", icon: <Wallet className="h-4 w-4" /> },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl border-2 text-xs font-bold transition ${
                  mode === opt.id
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                }`}
              >
                {opt.icon}
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Split Cash Input */}
        {mode === "SPLIT" && (
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
            <div>
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">Cash Received</label>
              <input
                type="number"
                min={0}
                max={totals.total}
                value={cashPart}
                onChange={(e) => setCashPart(Math.min(totals.total, Math.max(0, Number(e.target.value) || 0)))}
                className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-sm font-bold"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">UPI Balance</label>
              <div className="mt-1 flex h-11 items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-sm font-bold text-[var(--accent)]">
                {formatMoney(upiAmount, settings.currencySymbol, settings.locale)}
              </div>
            </div>
          </div>
        )}

        {/* Dynamic UPI QR */}
        {(mode === "UPI" || mode === "SPLIT") && qrUrl && (
          <div className="flex flex-col items-center rounded-2xl border border-[var(--border-subtle)] bg-white p-4 text-center text-[#1C1917]">
            <img src={qrUrl} alt="UPI Payment QR" className="h-44 w-44 rounded-lg" />
            <p className="mt-2 font-mono text-sm font-extrabold">
              Scan to pay {formatMoney(upiAmount, settings.currencySymbol, settings.locale)}
            </p>
            <p className="text-[11px] text-neutral-600">{settings.upiId}</p>
          </div>
        )}

        {/* Customer Link (for Stamps & Udhaar) */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Customer {mode === "UDHAAR" ? "(Required for Udhaar)" : "(Optional • Loyalty Stamps)"}
          </p>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold"
          >
            <option value="">-- Walk-in / New Customer --</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.phone}) • {c.stamps}★ {c.udhaarDue > 0 ? `• Due ${formatMoney(c.udhaarDue, settings.currencySymbol)}` : ""}
              </option>
            ))}
          </select>

          {!customerId && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Customer name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
                />
                <input
                  type="tel"
                  placeholder="10-digit mobile"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-mono"
                />
              </div>
              {newPhone.replace(/\D/g, "").length >= 10 && (
                <BirthdayPicker
                  day={bdayDay}
                  month={bdayMonth}
                  onChange={({ day, month }) => {
                    setBdayDay(day);
                    setBdayMonth(month);
                  }}
                  label="Birthday (optional — for WhatsApp wishes & offers)"
                />
              )}
            </div>
          )}

          {offer.stampEnabled && (customerId || newPhone.length >= 10) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={awardStamp}
                  onChange={(e) => setAwardStamp(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <Award className="h-3.5 w-3.5 text-[var(--accent)]" />
                Add +1 Loyalty Stamp
              </label>
              {canRedeem && (
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--status-ok-bg)] px-2 py-1 font-bold text-[var(--status-ok)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={redeemStamp}
                    onChange={(e) => setRedeemStamp(e.target.checked)}
                    className="h-4 w-4"
                  />
                  Redeem {offer.stampTarget} Stamps!
                </label>
              )}
            </div>
          )}
        </div>

        {error && (
          <p className="rounded-xl bg-[var(--status-urgent-bg)] px-3 py-2 text-xs font-bold text-[var(--status-urgent)]">
            {error}
          </p>
        )}

        {/* Table Transfer & Split Bill Controls */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Table &amp; Bill Tools
            </span>
            <button
              type="button"
              onClick={() => setSplitOpen((v) => !v)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-bold hover:border-[var(--accent)]"
            >
              <Split className="h-3.5 w-3.5 text-[var(--accent)]" />
              {splitOpen ? "Hide Split" : "Split Bill"}
            </button>
          </div>

          {tables.length > 1 && (
            <div className="flex items-center gap-2">
              <select
                value={targetTableId}
                onChange={(e) => setTargetTableId(e.target.value)}
                className="h-9 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold"
              >
                <option value="">Move order to another table...</option>
                {tables
                  .filter((t) => t.id !== order.tableId)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} — {t.label} ({t.status === "EMPTY" ? "Free" : "Occupied"})
                    </option>
                  ))}
              </select>
              <button
                type="button"
                disabled={!targetTableId || busy}
                onClick={() => void handleTransfer()}
                className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-bold hover:border-[var(--accent)] disabled:opacity-40"
              >
                Move
              </button>
            </div>
          )}

          {splitOpen && (
            <div className="pt-2 border-t border-dashed border-[var(--border-subtle)] space-y-2.5">
              <div className="inline-flex rounded-xl bg-[var(--bg-surface)] p-0.5 border border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setSplitMode("EQUAL")}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                    splitMode === "EQUAL" ? "bg-[var(--accent)] text-white" : "text-[var(--text-muted)]"
                  }`}
                >
                  Equal Share
                </button>
                <button
                  type="button"
                  onClick={() => setSplitMode("ITEMS")}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                    splitMode === "ITEMS" ? "bg-[var(--accent)] text-white" : "text-[var(--text-muted)]"
                  }`}
                >
                  By Item
                </button>
              </div>

              {splitMode === "EQUAL" ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--text-muted)]">Split between</span>
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEqualWays((w) => Math.max(2, w - 1))}
                        className="h-7 w-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-bold"
                      >
                        −
                      </button>
                      <span className="font-mono font-extrabold w-14 text-center">{equalWays} ways</span>
                      <button
                        type="button"
                        onClick={() => setEqualWays((w) => Math.min(10, w + 1))}
                        className="h-7 w-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {computeEqualSplitShares(totals.total, equalWays).map((share, idx) => (
                      <span
                        key={idx}
                        className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1 font-mono text-[11px] font-bold"
                      >
                        P{idx + 1}: {formatMoney(share, settings.currencySymbol, settings.locale)}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const shares = computeEqualSplitShares(totals.total, equalWays);
                      const text = `Bill #${order.orderNumber} (${formatMoney(totals.total, settings.currencySymbol, settings.locale)}) split ${equalWays} ways: ${shares
                        .map((s, i) => `P${i + 1} ${formatMoney(s, settings.currencySymbol, settings.locale)}`)
                        .join(", ")}`;
                      navigator.clipboard?.writeText(text);
                      setSplitCopied(true);
                      setTimeout(() => setSplitCopied(false), 1800);
                    }}
                    className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-bold"
                  >
                    {splitCopied ? "Copied share breakdown!" : "Copy Share Summary for WhatsApp"}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {order.items.map((item) => {
                    const picked = splitQty[item.id] ?? 0;
                    return (
                      <div key={item.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate">
                          {item.name} <span className="text-[var(--text-muted)]">(x{item.quantity})</span>
                        </span>
                        <div className="inline-flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setSplitQty((p) => ({ ...p, [item.id]: Math.max(0, (p[item.id] ?? 0) - 1) }))
                            }
                            className="h-7 w-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-bold"
                          >
                            −
                          </button>
                          <span className="font-mono font-bold w-5 text-center">{picked}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setSplitQty((p) => ({
                                ...p,
                                [item.id]: Math.min(item.quantity, (p[item.id] ?? 0) + 1),
                              }))
                            }
                            className="h-7 w-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-bold"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleItemSplit()}
                    className="h-9 w-full rounded-xl text-xs font-extrabold text-white"
                    style={{ background: "var(--accent)" }}
                  >
                    Create Split Bill from Selected Items
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleSettle}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold text-white shadow-md transition active:scale-[0.98] disabled:opacity-60"
          style={{ background: mode === "UDHAAR" ? "#B45309" : "#15803D" }}
        >
          <CheckCircle2 className="h-5 w-5" />
          {busy
            ? "Saving..."
            : mode === "UDHAAR"
            ? `Record Udhaar • ${formatMoney(totals.total, settings.currencySymbol, settings.locale)}`
            : `Settle ${mode} • ${formatMoney(totals.total, settings.currencySymbol, settings.locale)}`}
        </button>
      </div>
    </DrawerSheet>
  );
}
