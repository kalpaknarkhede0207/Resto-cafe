"use client";

import React, { useState } from "react";
import { Award, Cake, MessageCircle, Plus, Search, Wallet } from "lucide-react";
import type { CustomerDTO, OfferConfigDTO, SerializedSettings } from "@/lib/types";
import { DrawerSheet } from "@/components/ui/DrawerSheet";
import { BirthdayPicker } from "@/components/ui/BirthdayPicker";
import { formatBirthdayShort, formatMoney, isBirthdaySoon } from "@/lib/format";
import { buildWhatsAppLink } from "@/lib/whatsapp";

interface CustomerLedgerDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: CustomerDTO[];
  initialCustomerId?: string | null;
  settings: SerializedSettings;
  offer: OfferConfigDTO;
  onRefresh: () => void;
}

export function CustomerLedgerDrawer({
  open,
  onOpenChange,
  customers,
  initialCustomerId,
  settings,
  offer,
  onRefresh,
}: CustomerLedgerDrawerProps) {
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(initialCustomerId ?? null);
  const [showAdd, setShowAdd] = useState(false);

  // Add customer form
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [birthday, setBirthday] = useState("");
  const [openingUdhaar, setOpeningUdhaar] = useState(0);

  // Repayment form
  const [payAmt, setPayAmt] = useState("");
  const [payMode, setPayMode] = useState<"UPI" | "CASH">("UPI");
  const [payNote, setPayNote] = useState("");
  const [editBdayDay, setEditBdayDay] = useState("");
  const [editBdayMonth, setEditBdayMonth] = useState("");
  const [showEditBday, setShowEditBday] = useState(false);
  const [busy, setBusy] = useState(false);

  React.useEffect(() => {
    if (initialCustomerId) setSelectedId(initialCustomerId);
  }, [initialCustomerId]);

  const filtered = customers.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return c.name.toLowerCase().includes(q) || c.phone.includes(q);
  });

  const selected = customers.find((c) => c.id === selectedId) ?? null;

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          birthday: birthday || null,
          openingUdhaar,
        }),
      });
      if (res.ok) {
        setName("");
        setPhone("");
        setBirthday("");
        setOpeningUdhaar(0);
        setShowAdd(false);
        onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLedger = async (type: "PAYMENT" | "DEBIT") => {
    if (!selected) return;
    const amt = Number(payAmt);
    if (!amt || amt <= 0) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/customers/${selected.id}/ledger`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, amount: amt, mode: payMode, note: payNote || undefined }),
      });
      if (res.ok) {
        setPayAmt("");
        setPayNote("");
        onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleStamp = async (action: "ADD" | "REDEEM") => {
    if (!selected) return;
    await fetch(`/api/customers/${selected.id}/stamps`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    onRefresh();
  };

  const handleSaveBirthday = async () => {
    if (!selected || !editBdayDay || !editBdayMonth) return;
    await fetch(`/api/customers/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        birthdayDay: Number(editBdayDay),
        birthdayMonth: Number(editBdayMonth),
      }),
    });
    setShowEditBday(false);
    setEditBdayDay("");
    setEditBdayMonth("");
    onRefresh();
  };

  return (
    <DrawerSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Customer Udhaar & Birthdays"
      description="Manage credit balances, repayments, loyalty stamps & WhatsApp reminders"
      widthClass="sm:max-w-[600px]"
      headerRight={
        <button
          type="button"
          onClick={() => setShowAdd((s) => !s)}
          className="inline-flex h-11 items-center gap-1 rounded-xl px-3 text-xs font-bold text-white"
          style={{ background: "var(--accent)" }}
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      }
    >
      <div className="space-y-4">
        {showAdd && (
          <form
            onSubmit={handleAddCustomer}
            className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent-soft)]/40 p-3.5 space-y-2.5"
          >
            <p className="text-xs font-extrabold">Add New Customer</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                required
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <input
                required
                placeholder="10-digit phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-mono"
              />
              <input
                type="date"
                value={birthday}
                onChange={(e) => setBirthday(e.target.value)}
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <input
                type="number"
                min={0}
                placeholder="Opening Udhaar"
                value={openingUdhaar || ""}
                onChange={(e) => setOpeningUdhaar(Number(e.target.value) || 0)}
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="h-10 w-full rounded-xl text-xs font-bold text-white"
              style={{ background: "var(--accent)" }}
            >
              Save Customer
            </button>
          </form>
        )}

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Search customer by name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pl-9 pr-3 text-xs outline-none focus:border-[var(--accent)]"
          />
        </div>

        {/* Selected customer detail */}
        {selected && (
          <div className="rounded-2xl border-2 border-[var(--accent)]/40 bg-[var(--bg-elevated)] p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold">{selected.name}</h3>
                <p className="font-mono text-xs text-[var(--text-muted)]">
                  {selected.phone} • {selected.totalVisits} visits • Spent{" "}
                  {formatMoney(selected.totalSpent, settings.currencySymbol, settings.locale)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Udhaar Due</p>
                <p
                  className={`font-mono text-lg font-extrabold tabular-nums ${
                    selected.udhaarDue > 0 ? "text-[var(--status-urgent)]" : "text-[var(--status-ok)]"
                  }`}
                >
                  {formatMoney(selected.udhaarDue, settings.currencySymbol, settings.locale)}
                </p>
              </div>
            </div>

            {/* Birthday row */}
            <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <Cake className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Birthday:{" "}
                  <strong>{selected.birthday ? formatBirthdayShort(selected.birthday) : "Not saved"}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setShowEditBday((v) => !v)}
                  className="text-[11px] font-bold text-[var(--accent)] hover:underline"
                >
                  {showEditBday ? "Cancel" : selected.birthday ? "Edit" : "Add"}
                </button>
              </div>
              {showEditBday && (
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <BirthdayPicker
                      day={editBdayDay}
                      month={editBdayMonth}
                      onChange={({ day, month }) => {
                        setEditBdayDay(day);
                        setEditBdayMonth(month);
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSaveBirthday()}
                    className="h-10 rounded-xl px-3 text-xs font-bold text-white"
                    style={{ background: "var(--accent)" }}
                  >
                    Save
                  </button>
                </div>
              )}
            </div>

            {/* Stamp row */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                <Award className="h-4 w-4 text-[var(--accent)]" />
                Stamps: <span className="font-mono">{selected.stamps}/{offer.stampTarget}</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleStamp("ADD")}
                  className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-[11px] font-bold"
                >
                  +1 Stamp
                </button>
                {selected.stamps >= offer.stampTarget && (
                  <button
                    type="button"
                    onClick={() => handleStamp("REDEEM")}
                    className="h-8 rounded-lg bg-[var(--status-ok)] px-2.5 text-[11px] font-bold text-white"
                  >
                    Redeem
                  </button>
                )}
              </div>
            </div>

            {/* Log repayment */}
            <div className="flex flex-wrap gap-2">
              <input
                type="number"
                min={1}
                placeholder="Amount"
                value={payAmt}
                onChange={(e) => setPayAmt(e.target.value)}
                className="h-10 w-28 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-xs font-bold"
              />
              <select
                value={payMode}
                onChange={(e) => setPayMode(e.target.value as "UPI" | "CASH")}
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold"
              >
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
              </select>
              <input
                type="text"
                placeholder="Note (optional)"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                className="h-10 flex-1 min-w-[120px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => handleLedger("PAYMENT")}
                className="h-10 rounded-xl bg-[#15803D] px-3 text-xs font-bold text-white"
              >
                Record Paid
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleLedger("DEBIT")}
                className="h-10 rounded-xl bg-[#B45309] px-3 text-xs font-bold text-white"
              >
                + Udhaar
              </button>
            </div>

            {/* Ledger history */}
            {selected.ledger && selected.ledger.length > 0 && (
              <div className="max-h-36 overflow-y-auto space-y-1 border-t border-dashed border-[var(--border-subtle)] pt-2">
                {selected.ledger.map((l) => (
                  <div key={l.id} className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--text-muted)]">
                      {l.note || l.type} • {l.mode}
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        l.type === "PAYMENT" ? "text-[var(--status-ok)]" : "text-[var(--status-urgent)]"
                      }`}
                    >
                      {l.type === "PAYMENT" ? "-" : "+"}
                      {formatMoney(l.amount, settings.currencySymbol, settings.locale)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Customer List */}
        <div className="space-y-2">
          {filtered.map((c) => {
            const b = isBirthdaySoon(c.birthday, 14);
            const waUrl = buildWhatsAppLink({
              phone: c.phone,
              template:
                c.udhaarDue > 0 ? settings.whatsappUdhaarTpl : settings.whatsappBirthdayTpl,
              vars: {
                name: c.name,
                restaurant: settings.name,
                amount: formatMoney(c.udhaarDue, settings.currencySymbol, settings.locale),
              },
            });
            return (
              <div
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-2xl border p-3 transition ${
                  selectedId === c.id
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]/30"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-extrabold">{c.name}</span>
                    {b.soon && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                        <Cake className="h-2.5 w-2.5" />
                        {b.label}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                      <Award className="h-3 w-3 text-[var(--accent)]" />
                      {c.stamps}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">{c.phone}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-xs font-extrabold tabular-nums ${
                      c.udhaarDue > 0 ? "text-[var(--status-urgent)]" : "text-[var(--status-ok)]"
                    }`}
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    {formatMoney(c.udhaarDue, settings.currencySymbol, settings.locale)}
                  </span>
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#16A34A] text-white"
                    title="WhatsApp Customer"
                  >
                    <MessageCircle className="h-4 w-4" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </DrawerSheet>
  );
}
