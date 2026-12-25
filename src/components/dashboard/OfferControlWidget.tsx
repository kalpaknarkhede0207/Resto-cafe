"use client";

import React, { useState } from "react";
import { Award, Plus, Settings2, Sparkles, Tag, Trash2, X } from "lucide-react";
import type { OfferConfigDTO, PromoOfferDTO } from "@/lib/types";
import { Switch } from "@/components/ui/Switch";
import { formatMoney } from "@/lib/format";

interface OfferControlWidgetProps {
  offer: OfferConfigDTO;
  promoOffers: PromoOfferDTO[];
  currency: string;
  locale: string;
  onToggleOffer: (nextActive: boolean) => void;
  onOpenOffers: () => void;
  onRefresh: () => void;
}

export function OfferControlWidget({
  offer,
  promoOffers,
  currency,
  locale,
  onToggleOffer,
  onOpenOffers,
  onRefresh,
}: OfferControlWidgetProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<"DISCOUNT" | "STAMP">("DISCOUNT");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FLAT">("PERCENT");
  const [discountValue, setDiscountValue] = useState("15");
  const [minOrderAmount, setMinOrderAmount] = useState("299");
  const [stampTarget, setStampTarget] = useState("10");
  const [rewardText, setRewardText] = useState("Up to 50% Off Your Order!");
  const [busy, setBusy] = useState(false);

  const stampSlots = Array.from({ length: Math.min(10, Math.max(4, offer.stampTarget)) });
  const filledPreview = Math.min(stampSlots.length - 1, 6);

  const handleAddOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/promo-offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          kind,
          discountType,
          discountValue: Number(discountValue) || 0,
          minOrderAmount: Number(minOrderAmount) || 0,
          stampTarget: kind === "STAMP" ? Number(stampTarget) || 10 : null,
          rewardText: kind === "STAMP" ? rewardText.trim() || "Up to 50% off!" : null,
          isActive: true,
        }),
      });
      if (res.ok) {
        setTitle("");
        setShowAdd(false);
        onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const togglePromo = async (p: PromoOfferDTO, next: boolean) => {
    await fetch(`/api/promo-offers/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: next }),
    });
    onRefresh();
  };

  const deletePromo = async (id: string) => {
    await fetch(`/api/promo-offers/${id}`, { method: "DELETE" });
    onRefresh();
  };

  return (
    <section className="flex flex-col rounded-3xl card-surface p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Tag className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold tracking-tight">Discount & Stamp Offers</h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Create multiple offers & manage 10-order loyalty
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-extrabold text-white transition active:scale-95"
            style={{ background: "var(--accent)" }}
          >
            {showAdd ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showAdd ? "Cancel" : "Add Offer"}
          </button>
          <button
            type="button"
            onClick={onOpenOffers}
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold hover:border-[var(--accent)]"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Rules
          </button>
        </div>
      </div>

      {/* Inline Add New Offer Form */}
      {showAdd && (
        <form
          onSubmit={handleAddOffer}
          className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent-soft)]/35 p-3.5 space-y-2.5"
        >
          <p className="text-xs font-extrabold">Add New Discount or Stamp Offer</p>
          <div className="grid grid-cols-2 gap-2">
            {(["DISCOUNT", "STAMP"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`h-9 rounded-xl border text-xs font-bold ${
                  kind === k
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                }`}
              >
                {k === "DISCOUNT" ? "Discount Offer" : "Stamp Offer"}
              </button>
            ))}
          </div>
          <input
            required
            placeholder="Offer title (e.g. Weekend 20% Off or 10-Order 50% Club)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold"
          />
          {kind === "DISCOUNT" ? (
            <div className="grid grid-cols-3 gap-2">
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as "PERCENT" | "FLAT")}
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-bold"
              >
                <option value="PERCENT">% Off</option>
                <option value="FLAT">Flat {currency}</option>
              </select>
              <input
                type="number"
                min={1}
                placeholder="Value"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs font-bold"
              />
              <input
                type="number"
                min={0}
                placeholder="Min Bill"
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs font-bold"
              />
            </div>
          ) : (
            <div className="grid grid-cols-[90px_1fr] gap-2">
              <input
                type="number"
                min={2}
                max={30}
                placeholder="Orders"
                value={stampTarget}
                onChange={(e) => setStampTarget(e.target.value)}
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs font-bold"
              />
              <input
                placeholder="Reward (e.g. Up to 50% off order)"
                value={rewardText}
                onChange={(e) => setRewardText(e.target.value)}
                className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
              />
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="flex h-10 w-full items-center justify-center rounded-xl text-xs font-extrabold text-white"
            style={{ background: "var(--accent)" }}
          >
            {busy ? "Adding..." : "Save & Publish Offer"}
          </button>
        </form>
      )}

      {/* Primary Live Discount Switch */}
      <div
        className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition ${
          offer.isActive
            ? "border-[var(--status-ok)]/40 bg-[var(--status-ok-bg)]"
            : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles
              className={`h-3.5 w-3.5 ${offer.isActive ? "text-[var(--status-ok)]" : "text-[var(--text-muted)]"}`}
            />
            <span className="text-[11px] font-extrabold uppercase tracking-wider">
              {offer.isActive ? "Primary Offer Live" : "Primary Offer Paused"}
            </span>
          </div>
          <p className="mt-0.5 text-sm font-extrabold truncate">{offer.title}</p>
          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {offer.discountType === "PERCENT"
              ? `${offer.discountValue}% off`
              : `${formatMoney(offer.discountValue, currency, locale)} flat off`}{" "}
            above {formatMoney(offer.minOrderAmount, currency, locale)}
          </p>
        </div>
        <Switch
          size="lg"
          checked={offer.isActive}
          onCheckedChange={onToggleOffer}
          label="Toggle live discount offer"
        />
      </div>

      {/* 10-Order Loyalty Stamp Card Preview */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
            <Award className="h-4 w-4 text-[var(--accent)]" />
            {offer.stampTarget}-Order Stamp Loyalty
          </span>
          <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent)]">
            Up to {offer.stampRewardPercent}% Off
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1.5 py-1">
          {stampSlots.map((_, idx) => {
            const isFilled = idx < filledPreview;
            return (
              <div
                key={idx}
                className={`flex h-8 items-center justify-center rounded-full border-2 font-mono text-[11px] font-extrabold ${
                  isFilled
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
                }`}
              >
                {idx + 1}
              </div>
            );
          })}
        </div>

        <p className="mt-2 text-[11px] text-[var(--text-muted)]">
          Reward: <strong className="text-[var(--text-primary)]">{offer.stampRewardText}</strong> (max{" "}
          {formatMoney(offer.stampMaxDiscount, currency, locale)} off)
        </p>
      </div>

      {/* All Custom Promo Offers List */}
      <div className="space-y-1.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          All Offers ({promoOffers.length})
        </p>
        {promoOffers.map((p) => (
          <div
            key={p.id}
            className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-extrabold truncate">{p.title}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                    p.kind === "STAMP"
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "bg-[var(--status-info-bg)] text-[var(--status-info)]"
                  }`}
                >
                  {p.kind}
                </span>
              </div>
              <p className="text-[10px] text-[var(--text-muted)] truncate">
                {p.kind === "STAMP"
                  ? `${p.stampTarget ?? 10} orders • ${p.rewardText || "Reward unlocked"}`
                  : `${p.discountType === "PERCENT" ? `${p.discountValue}% off` : `${formatMoney(p.discountValue, currency)} off`}${p.minOrderAmount > 0 ? ` above ${formatMoney(p.minOrderAmount, currency)}` : ""}`}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Switch
                checked={p.isActive}
                onCheckedChange={(v) => void togglePromo(p, v)}
                label={`Toggle ${p.title}`}
              />
              <button
                type="button"
                onClick={() => void deletePromo(p.id)}
                aria-label={`Delete ${p.title}`}
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--status-urgent)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
