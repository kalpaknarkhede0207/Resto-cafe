"use client";

import React, { useEffect, useState } from "react";
import { Palette, Save, Shield } from "lucide-react";
import type { SerializedSettings } from "@/lib/types";
import { ACCENT_PRESETS } from "@/lib/copy";
import { DrawerSheet } from "@/components/ui/DrawerSheet";
import { Switch } from "@/components/ui/Switch";
import { useTheme } from "@/components/ThemeProvider";

interface SettingsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: SerializedSettings;
  onSaved: (next: SerializedSettings) => void;
}

export function SettingsDrawer({
  open,
  onOpenChange,
  settings,
  onSaved,
}: SettingsDrawerProps) {
  const { setAccent } = useTheme();
  const [form, setForm] = useState(settings);
  const [newPin, setNewPin] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setForm(settings);
    setNewPin("");
    setNewPassword("");
    setMsg(null);
  }, [settings, open]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        tagline: form.tagline,
        monogram: form.monogram,
        accentPreset: form.accentPreset,
        currencySymbol: form.currencySymbol,
        gstEnabled: form.gstEnabled,
        gstPercent: form.gstPercent,
        gstin: form.gstin || null,
        upiId: form.upiId,
        upiPayeeName: form.upiPayeeName,
        thermalPaperWidth: form.thermalPaperWidth,
        receiptFooter: form.receiptFooter,
        prepWarnMinutes: form.prepWarnMinutes,
        prepUrgentMinutes: form.prepUrgentMinutes,
        whatsappUdhaarTpl: form.whatsappUdhaarTpl,
        whatsappBirthdayTpl: form.whatsappBirthdayTpl,
        autoPromoteQueue: form.autoPromoteQueue,
        msgQueued: form.msgQueued,
        msgInProcess: form.msgInProcess,
        msgDelivered: form.msgDelivered,
        publicBaseUrl: form.publicBaseUrl?.trim() || null,
        googleReviewEnabled: form.googleReviewEnabled,
        googleReviewUrl: form.googleReviewUrl?.trim() || null,
        googleReviewMinStars: form.googleReviewMinStars,
        adminEmail: form.adminEmail,
      };
      if (newPin.trim().length === 4) payload.newPin = newPin.trim();
      if (newPassword.trim().length >= 6) payload.newPassword = newPassword.trim();

      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "Could not save settings");
        return;
      }
      setAccent(data.settings.accentPreset);
      onSaved(data.settings);
      setMsg("Saved! Changes synced across dashboard & QR menus.");
      setNewPin("");
      setNewPassword("");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DrawerSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Brand & System Settings"
      description="White-label name, colors, GST, UPI, thermal receipts, templates & PIN"
      widthClass="sm:max-w-[580px]"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {/* Branding */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-3">
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
            <Palette className="h-3.5 w-3.5 text-[var(--accent)]" />
            Restaurant Identity (White-Label)
          </p>
          <div className="grid grid-cols-[1fr_90px] gap-2">
            <div>
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">Restaurant Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">Monogram</label>
              <input
                required
                maxLength={5}
                value={form.monogram}
                onChange={(e) => setForm((f) => ({ ...f, monogram: e.target.value.toUpperCase() }))}
                className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-center font-mono text-sm font-bold"
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[var(--text-muted)]">Tagline</label>
            <input
              value={form.tagline}
              onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[var(--text-muted)]">
              Public App URL (used on printed Table QR Cards)
            </label>
            <input
              type="url"
              placeholder="https://your-cafe.vercel.app"
              value={form.publicBaseUrl ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, publicBaseUrl: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-xs"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[var(--text-muted)] block mb-1.5">
              Accent Theme Preset
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.entries(ACCENT_PRESETS).map(([key, p]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setForm((f) => ({ ...f, accentPreset: key }));
                    setAccent(key);
                  }}
                  className={`flex min-h-11 items-center gap-2 rounded-xl border-2 px-2.5 text-[11px] font-bold transition ${
                    form.accentPreset === key
                      ? "border-[var(--accent)] bg-[var(--bg-surface)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)]/50"
                  }`}
                >
                  <span className="h-4 w-4 rounded-full shrink-0" style={{ backgroundColor: p.swatch }} />
                  <span className="truncate">{p.label.split(" ")[0]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Billing, GST & UPI */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Billing, GST & UPI
            </span>
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              GST On
              <Switch
                checked={form.gstEnabled}
                onCheckedChange={(v) => setForm((f) => ({ ...f, gstEnabled: v }))}
              />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">Currency</label>
              <input
                value={form.currencySymbol}
                onChange={(e) => setForm((f) => ({ ...f, currencySymbol: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-bold"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">GST %</label>
              <input
                type="number"
                step="0.5"
                min={0}
                max={28}
                value={form.gstPercent}
                onChange={(e) => setForm((f) => ({ ...f, gstPercent: Number(e.target.value) || 0 }))}
                className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-xs font-bold"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">Receipt Size</label>
              <select
                value={form.thermalPaperWidth}
                onChange={(e) => setForm((f) => ({ ...f, thermalPaperWidth: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-bold"
              >
                <option value="80mm">80mm</option>
                <option value="58mm">58mm</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">UPI ID</label>
              <input
                value={form.upiId}
                onChange={(e) => setForm((f) => ({ ...f, upiId: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">GSTIN (Optional)</label>
              <input
                value={form.gstin ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-xs"
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[var(--text-muted)]">Receipt Footer Message</label>
            <input
              value={form.receiptFooter}
              onChange={(e) => setForm((f) => ({ ...f, receiptFooter: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">KOT Warn (min)</label>
              <input
                type="number"
                min={1}
                value={form.prepWarnMinutes}
                onChange={(e) => setForm((f) => ({ ...f, prepWarnMinutes: Number(e.target.value) || 10 }))}
                className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[var(--text-muted)]">KOT Urgent (min)</label>
              <input
                type="number"
                min={2}
                value={form.prepUrgentMinutes}
                onChange={(e) => setForm((f) => ({ ...f, prepUrgentMinutes: Number(e.target.value) || 18 }))}
                className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-xs"
              />
            </div>
          </div>
        </div>

        {/* WhatsApp Templates */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-2.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
            WhatsApp Templates
          </p>
          <div>
            <label className="text-[11px] font-semibold text-[var(--text-muted)]">
              Udhaar Reminder (vars: {"{name}"}, {"{amount}"}, {"{restaurant}"})
            </label>
            <textarea
              rows={2}
              value={form.whatsappUdhaarTpl}
              onChange={(e) => setForm((f) => ({ ...f, whatsappUdhaarTpl: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[var(--text-muted)]">
              Birthday Offer (vars: {"{name}"}, {"{restaurant}"})
            </label>
            <textarea
              rows={2}
              value={form.whatsappBirthdayTpl}
              onChange={(e) => setForm((f) => ({ ...f, whatsappBirthdayTpl: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs"
            />
          </div>
        </div>

        {/* Queue & Warm Guest Messages */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Queue & Warm Messages
            </span>
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              Auto-Next
              <Switch
                checked={form.autoPromoteQueue}
                onCheckedChange={(v) => setForm((f) => ({ ...f, autoPromoteQueue: v }))}
              />
            </label>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[var(--text-muted)]">
              Queued Message (vars: {"{name}"}, {"{position}"}, {"{token}"}, {"{eta}"})
            </label>
            <textarea
              rows={2}
              value={form.msgQueued}
              onChange={(e) => setForm((f) => ({ ...f, msgQueued: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[var(--text-muted)]">
              In Process Message (vars: {"{name}"}, {"{table}"}, {"{token}"})
            </label>
            <textarea
              rows={2}
              value={form.msgInProcess}
              onChange={(e) => setForm((f) => ({ ...f, msgInProcess: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[var(--text-muted)]">
              Delivered Message (vars: {"{name}"}, {"{table}"}, {"{token}"})
            </label>
            <textarea
              rows={2}
              value={form.msgDelivered}
              onChange={(e) => setForm((f) => ({ ...f, msgDelivered: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs"
            />
          </div>
        </div>

        {/* Google Reviews Upgrade (Optional Smart Routing) */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Google Reviews Upgrade
            </span>
            <Switch
              checked={form.googleReviewEnabled}
              onCheckedChange={(v) => setForm((f) => ({ ...f, googleReviewEnabled: v }))}
              label="Enable Google Reviews prompt"
            />
          </div>
          <input
            type="url"
            placeholder="https://g.page/r/YOUR_PLACE_ID/review"
            value={form.googleReviewUrl ?? ""}
            onChange={(e) => setForm((f) => ({ ...f, googleReviewUrl: e.target.value }))}
            className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-xs"
          />
          <div>
            <label className="text-[11px] font-semibold text-[var(--text-muted)]">
              Show Google Review prompt when guest rates
            </label>
            <select
              value={form.googleReviewMinStars}
              onChange={(e) => setForm((f) => ({ ...f, googleReviewMinStars: Number(e.target.value) || 4 }))}
              className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-bold"
            >
              <option value={4}>4★ &amp; 5★ (Recommended — keeps 1–3★ private)</option>
              <option value={5}>5★ only</option>
              <option value={1}>All ratings (1–5★)</option>
            </select>
          </div>
        </div>

        {/* Security */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-2.5">
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
            <Shield className="h-3.5 w-3.5 text-[var(--accent)]" />
            Admin Login Credentials
          </p>
          <input
            type="email"
            value={form.adminEmail}
            onChange={(e) => setForm((f) => ({ ...f, adminEmail: e.target.value }))}
            className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="password"
              placeholder="New 4-digit PIN (optional)"
              maxLength={4}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-xs"
            />
            <input
              type="password"
              placeholder="New password (optional)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
            />
          </div>
        </div>

        {msg && (
          <p className="rounded-xl bg-[var(--status-ok-bg)] px-3 py-2 text-xs font-bold text-[var(--status-ok)]">
            {msg}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold text-white"
          style={{ background: "var(--accent)" }}
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save Brand & Settings"}
        </button>
      </form>
    </DrawerSheet>
  );
}
