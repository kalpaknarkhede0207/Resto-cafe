"use client";

import React, { useState } from "react";
import { Copy, ExternalLink, Plus, Trash2, Users } from "lucide-react";
import type { StaffMemberDTO } from "@/lib/types";
import { DrawerSheet } from "@/components/ui/DrawerSheet";
import { Switch } from "@/components/ui/Switch";

interface StaffManagerDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staff: StaffMemberDTO[];
  onRefresh: () => void;
}

export function StaffManagerDrawer({
  open,
  onOpenChange,
  staff,
  onRefresh,
}: StaffManagerDrawerProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"WAITER" | "KITCHEN" | "MANAGER">("WAITER");
  const [pin, setPin] = useState("");
  const [assignedTables, setAssignedTables] = useState("ALL");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const staffUrl =
    typeof window !== "undefined" ? `${window.location.origin}/staff` : "/staff";

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone: phone || null, role, pin, assignedTables }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not add staff");
        return;
      }
      setName("");
      setPhone("");
      setPin("");
      setAssignedTables("ALL");
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (member: StaffMemberDTO, isActive: boolean) => {
    await fetch(`/api/staff/${member.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
    onRefresh();
  };

  const deleteStaff = async (id: string) => {
    await fetch(`/api/staff/${id}`, { method: "DELETE" });
    onRefresh();
  };

  return (
    <DrawerSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Staff & Waiter App"
      description="Add waiters/staff with 4-digit PINs — they see live Waiter Calls at /staff"
      widthClass="sm:max-w-[580px]"
    >
      <div className="space-y-4">
        {/* Shareable Staff App URL card */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--accent)]/35 bg-[var(--accent-soft)]/50 p-3.5">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
              Staff Mobile Dashboard Link
            </p>
            <p className="font-mono text-xs font-bold truncate">{staffUrl}</p>
            <p className="text-[10px] text-[var(--text-muted)]">
              Zero access to revenue, profit, Udhaar, or settings.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(staffUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-bold"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? "Copied!" : "Copy"}
            </button>
            <a
              href="/staff"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-bold text-white"
              style={{ background: "var(--accent)" }}
            >
              Open <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Add Staff Form */}
        <form
          onSubmit={handleAdd}
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 space-y-2.5"
        >
          <p className="text-xs font-extrabold">Add New Staff Member</p>
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              placeholder="Name (e.g. Kabir)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold"
            />
            <input
              placeholder="Phone (optional)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-xs"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "WAITER" | "KITCHEN" | "MANAGER")}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-bold"
            >
              <option value="WAITER">Waiter</option>
              <option value="KITCHEN">Kitchen</option>
              <option value="MANAGER">Manager</option>
            </select>
            <input
              required
              maxLength={4}
              placeholder="4-digit PIN"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-xs font-bold"
            />
            <input
              placeholder="Tables (ALL / T-01,T-02)"
              value={assignedTables}
              onChange={(e) => setAssignedTables(e.target.value)}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs"
            />
          </div>
          {error && (
            <p className="text-xs font-bold text-[var(--status-urgent)]">{error}</p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold text-white"
            style={{ background: "var(--accent)" }}
          >
            <Plus className="h-4 w-4" />
            {busy ? "Adding..." : "Add Staff Member"}
          </button>
        </form>

        {/* Staff List */}
        <div className="space-y-2">
          <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            <Users className="h-3.5 w-3.5" />
            Team ({staff.length})
          </p>
          {staff.map((m) => {
            const ack = m.avgAckSeconds ?? null;
            const slaLabel =
              ack === null ? "No calls yet" : ack < 60 ? `${ack}s` : `${Math.round(ack / 60)}m ${ack % 60}s`;
            const slaTone =
              ack === null
                ? "bg-[var(--bg-surface)] text-[var(--text-muted)]"
                : ack < 60
                ? "bg-[var(--status-ok-bg)] text-[var(--status-ok)]"
                : ack <= 180
                ? "bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                : "bg-[var(--status-urgent-bg)] text-[var(--status-urgent)]";

            return (
            <div
              key={m.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-extrabold">{m.name}</span>
                    <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                      {m.role}
                    </span>
                    {m.activeShift && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-ok-bg)] px-2 py-0.5 text-[9px] font-extrabold text-[var(--status-ok)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-ok)] animate-pulse" />
                        On Shift
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] font-mono">
                    Tables: {m.assignedTables}
                    {m.phone ? ` • ${m.phone}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Switch
                    checked={m.isActive}
                    onCheckedChange={(v) => void toggleActive(m, v)}
                    label={`Toggle ${m.name}`}
                  />
                  <button
                    type="button"
                    onClick={() => void deleteStaff(m.id)}
                    aria-label={`Remove ${m.name}`}
                    className="p-1.5 text-[var(--text-muted)] hover:text-[var(--status-urgent)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-dashed border-[var(--border-subtle)] text-[10px] font-bold">
                <span className="rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-0.5 font-mono">
                  Hrs: {(m.hoursToday ?? 0).toFixed(1)}h today / {(m.hours7d ?? 0).toFixed(1)}h (7d)
                </span>
                <span className="rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-0.5 font-mono">
                  Calls (7d): {m.callsHandled7d ?? 0}
                </span>
                <span className={`rounded-full px-2 py-0.5 font-mono ${slaTone}`}>
                  Avg Response: {slaLabel}
                </span>
              </div>
            </div>
            );
          })}
        </div>
      </div>
    </DrawerSheet>
  );
}
