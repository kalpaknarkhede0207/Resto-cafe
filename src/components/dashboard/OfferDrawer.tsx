"use client";

import React, { useEffect, useState } from "react";
import { Award, Save, Tag } from "lucide-react";
import type { OfferConfigDTO } from "@/lib/types";
import { DrawerSheet } from "@/components/ui/DrawerSheet";
import { Switch } from "@/components/ui/Switch";

interface OfferDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  offer: OfferConfigDTO;
  currency: string;
  onSaved: (offer: OfferConfigDTO) => void;
}

export function OfferDrawer({
  open,
  onOpenChange,
  offer,
  currency,
  onSaved,
}: OfferDrawerProps) {
  const [form, setForm] = useState<OfferConfigDTO>(offer);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(offer);
  }, [offer, open]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/offers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        const data = await res.json();
        onSaved(data.offer);
        onOpenChange(false);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <DrawerSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Discount & Stamp Offers"
      description="Control live promotional offers & loyalty stamp rewards"
    >
      <form onSubmit={handleSave} className="space-y-5">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-extrabold">
              <Tag className="h-4 w-4 text-[var(--accent)]" />
              Discount Offer Active
            </span>
            <Switch
              checked={form.isActive}
              onCheckedChange={(v) => setForm((f) => ({ ...f, isActive: v }))}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[var(--text-muted)]">Headline shown on QR Menu</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-xs font-semibold text-[var(--text-muted)]">Type</label>
              <select
                value={form.discountType}
                onChange={(e) => setForm((f) => ({ ...f, discountType: e.target.value }))}
                className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-bold"
              >
                <option value="PERCENT">Percent %</option>
                <option value="FLAT">Flat {currency}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[var(--text-muted)]">Value</label>
              <input
                type="number"
                min={0}
                value={form.discountValue}
                onChange={(e) => setForm((f) => ({ ...f, discountValue: Number(e.target.value) || 0 }))}
                className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-sm font-bold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[var(--text-muted)]">Min Bill</label>
              <input
                type="number"
                min={0}
                value={form.minOrderAmount}
                onChange={(e) => setForm((f) => ({ ...f, minOrderAmount: Number(e.target.value) || 0 }))}
                className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-sm font-bold"
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-extrabold">
              <Award className="h-4 w-4 text-[var(--accent)]" />
              Stamp Card Loyalty
            </span>
            <Switch
              checked={form.stampEnabled}
              onCheckedChange={(v) => setForm((f) => ({ ...f, stampEnabled: v }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-semibold text-[var(--text-muted)]">Orders Required</label>
              <input
                type="number"
                min={2}
                max={30}
                value={form.stampTarget}
                onChange={(e) => setForm((f) => ({ ...f, stampTarget: Number(e.target.value) || 10 }))}
                className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-sm font-bold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[var(--text-muted)]">Min Bill per Stamp</label>
              <input
                type="number"
                min={0}
                value={form.stampMinBill}
                onChange={(e) => setForm((f) => ({ ...f, stampMinBill: Number(e.target.value) || 0 }))}
                className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-sm font-bold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[var(--text-muted)]">Reward % Off</label>
              <input
                type="number"
                min={5}
                max={100}
                value={form.stampRewardPercent}
                onChange={(e) => setForm((f) => ({ ...f, stampRewardPercent: Number(e.target.value) || 50 }))}
                className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-sm font-bold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[var(--text-muted)]">Max Discount ({currency})</label>
              <input
                type="number"
                min={0}
                value={form.stampMaxDiscount}
                onChange={(e) => setForm((f) => ({ ...f, stampMaxDiscount: Number(e.target.value) || 0 }))}
                className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-sm font-bold"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[var(--text-muted)]">Reward Description</label>
            <input
              required
              value={form.stampRewardText}
              onChange={(e) => setForm((f) => ({ ...f, stampRewardText: e.target.value }))}
              className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold text-white"
          style={{ background: "var(--accent)" }}
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save & Sync Live"}
        </button>
      </form>
    </DrawerSheet>
  );
}
