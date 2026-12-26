"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BellRing,
  Check,
  CheckCheck,
  ChefHat,
  Clock,
  Delete,
  Droplets,
  HelpCircle,
  LogOut,
  Moon,
  Radio,
  Receipt,
  Sun,
  Utensils,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { formatElapsed } from "@/lib/format";
import { WAITER_REASON_META } from "@/lib/copy";

interface StaffMember {
  id: string;
  name: string;
  role: string;
  assignedTables: string;
}

interface StaffCall {
  id: string;
  table: { id: string; code: string; label: string };
  reason: string;
  note: string | null;
  status: string;
  claimedById: string | null;
  claimedByName: string | null;
  createdAt: string;
}

interface StaffOrder {
  id: string;
  orderNumber: number;
  tokenLabel: string;
  status: string;
  table: { code: string; label: string } | null;
  guestName: string | null;
  notes: string | null;
  items: { id: string; name: string; quantity: number; note: string | null }[];
}

function chime() {
  try {
    if (navigator.vibrate) navigator.vibrate([150, 70, 150]);
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(740, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(980, ctx.currentTime + 0.16);
    g.gain.setValueAtTime(0.09, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {}
}

const REASON_ICON: Record<string, React.ReactNode> = {
  WATER: <Droplets className="h-4 w-4" />,
  BILL: <Receipt className="h-4 w-4" />,
  CUTLERY: <Utensils className="h-4 w-4" />,
  HELP: <HelpCircle className="h-4 w-4" />,
};

export function StaffPortalClient({
  brandName,
  monogram,
  accentPreset,
  showDemoHints = false,
}: {
  brandName: string;
  monogram: string;
  accentPreset: string;
  showDemoHints?: boolean;
}) {
  const { theme, toggleTheme, setAccent } = useTheme();
  const [member, setMember] = useState<StaffMember | null>(null);
  const [checking, setChecking] = useState(true);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [calls, setCalls] = useState<StaffCall[]>([]);
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [activeShift, setActiveShift] = useState<{ id: string; clockInAt: string } | null>(null);
  const [shiftBusy, setShiftBusy] = useState(false);
  const [connected, setConnected] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const soundRef = useRef(true);
  const [tab, setTab] = useState<"calls" | "orders">("calls");
  const [onlyMine, setOnlyMine] = useState(false);
  const [tick, setTick] = useState(0);
  void tick;

  useEffect(() => {
    setAccent(accentPreset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accentPreset]);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 10000);
    return () => clearInterval(id);
  }, []);

  const loadDashboard = useCallback(async () => {
    const res = await fetch("/api/staff/dashboard", { cache: "no-store" });
    if (res.status === 401) {
      setMember(null);
      setChecking(false);
      return;
    }
    if (res.ok) {
      const data = await res.json();
      setMember(data.member);
      setCalls(data.waiterCalls ?? []);
      setOrders(data.orders ?? []);
      setActiveShift(data.activeShift ?? null);
    }
    setChecking(false);
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!member) return;
    const es = new EventSource("/api/staff/events");
    es.addEventListener("connected", () => setConnected(true));
    es.onmessage = (ev) => {
      try {
        const p = JSON.parse(ev.data) as { type: string };
        if (p.type === "waiter:created" && soundRef.current) chime();
        void loadDashboard();
      } catch {}
    };
    es.onerror = () => setConnected(false);
    return () => es.close();
  }, [member, loadDashboard]);

  const submitPin = async (val: string) => {
    setError(null);
    const res = await fetch("/api/staff/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: val }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error || "Incorrect PIN");
      setPin("");
      return;
    }
    setPin("");
    await loadDashboard();
  };

  const handleDigit = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) void submitPin(next);
  };

  const handleCallAction = async (id: string, status: "ACKNOWLEDGED" | "RESOLVED") => {
    await fetch(`/api/waiter-calls/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await loadDashboard();
  };

  const handleLogout = async () => {
    await fetch("/api/staff/logout", { method: "POST" });
    setMember(null);
    setActiveShift(null);
  };

  const toggleShift = async () => {
    setShiftBusy(true);
    try {
      const action = activeShift ? "CLOCK_OUT" : "CLOCK_IN";
      const res = await fetch("/api/staff/shift", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        await loadDashboard();
      }
    } finally {
      setShiftBusy(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-sm font-semibold text-[var(--text-muted)]">
        Loading Staff App...
      </div>
    );
  }

  // Staff PIN Login Screen
  if (!member) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] p-6">
        <div className="w-full max-w-xs rounded-3xl card-surface p-6 text-center">
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-base font-extrabold text-white shadow-sm"
            style={{ background: "var(--accent)" }}
          >
            {monogram}
          </div>
          <h1 className="mt-3 text-lg font-extrabold tracking-tight">{brandName}</h1>
          <p className="text-xs text-[var(--text-muted)]">Staff Waiter App • Enter 4-Digit PIN</p>

          {error && (
            <p className="mt-3 rounded-xl bg-[var(--status-urgent-bg)] px-3 py-2 text-xs font-bold text-[var(--status-urgent)]">
              {error}
            </p>
          )}

          <div className="flex justify-center gap-3.5 my-5">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={`h-4 w-4 rounded-full border-2 ${
                  i < pin.length ? "border-[var(--accent)] bg-[var(--accent)]" : "border-[var(--border-strong)]"
                }`}
              />
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="h-14 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono text-xl font-bold active:scale-95"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPin("")}
              className="h-14 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-muted)]"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => handleDigit("0")}
              className="h-14 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono text-xl font-bold active:scale-95"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => setPin((p) => p.slice(0, -1))}
              aria-label="Backspace"
              className="h-14 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-muted)]"
            >
              <Delete className="h-5 w-5" />
            </button>
          </div>
          {showDemoHints && (
            <p className="mt-4 text-[10px] text-[var(--text-muted)]">
              Demo Staff PINs: <span className="font-mono font-bold">2222</span> (Rohan) •{" "}
              <span className="font-mono font-bold">3333</span> (Meera)
            </p>
          )}
        </div>
      </div>
    );
  }

  const assignedList =
    member.assignedTables === "ALL"
      ? null
      : member.assignedTables.split(",").map((s) => s.trim().toUpperCase());

  const visibleCalls = onlyMine && assignedList
    ? calls.filter((c) => assignedList.includes(c.table.code.toUpperCase()))
    : calls;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-24">
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-4 py-3">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold text-white"
              style={{ background: "var(--accent)" }}
            >
              {monogram}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-extrabold truncate">{member.name}</h1>
                <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[9px] font-extrabold text-[var(--accent)]">
                  {member.role}
                </span>
                <Radio
                  className={`h-3 w-3 ${connected ? "text-[var(--status-ok)]" : "text-[var(--status-warn)]"}`}
                />
              </div>
              <p className="text-[11px] text-[var(--text-muted)] font-mono truncate">
                Tables: {member.assignedTables}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
            >
              {soundOn ? <Volume2 className="h-4 w-4 text-[var(--accent)]" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 pt-4 space-y-3">
        {/* Shift Clock-In / Clock-Out Bar */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  activeShift ? "bg-[var(--status-ok)] animate-pulse" : "bg-[var(--text-muted)]"
                }`}
              />
              <span className="text-xs font-extrabold">
                {activeShift ? "On Shift" : "Not Clocked In"}
              </span>
            </div>
            {activeShift && (
              <p className="text-[11px] font-mono text-[var(--text-muted)]">
                Started {formatElapsed(activeShift.clockInAt)} ago
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={shiftBusy}
            onClick={() => void toggleShift()}
            className="h-9 rounded-xl px-3.5 text-xs font-extrabold text-white transition active:scale-95 disabled:opacity-60"
            style={{ background: activeShift ? "#B45309" : "#15803D" }}
          >
            {shiftBusy ? "..." : activeShift ? "Clock Out" : "Clock In"}
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[var(--bg-surface)] p-1 border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setTab("calls")}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl text-xs font-extrabold transition ${
              tab === "calls" ? "bg-[var(--accent)] text-white" : "text-[var(--text-muted)]"
            }`}
          >
            <BellRing className="h-4 w-4" />
            Waiter Calls ({visibleCalls.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("orders")}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl text-xs font-extrabold transition ${
              tab === "orders" ? "bg-[var(--accent)] text-white" : "text-[var(--text-muted)]"
            }`}
          >
            <ChefHat className="h-4 w-4" />
            Live Queue ({orders.length})
          </button>
        </div>

        {tab === "calls" && (
          <div className="space-y-3">
            {assignedList && (
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[var(--text-muted)]">
                <input
                  type="checkbox"
                  checked={onlyMine}
                  onChange={(e) => setOnlyMine(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                Show only my assigned tables ({member.assignedTables})
              </label>
            )}

            {visibleCalls.length === 0 ? (
              <div className="rounded-3xl card-surface p-10 text-center space-y-1">
                <BellRing className="mx-auto h-7 w-7 text-[var(--text-muted)]/60" />
                <p className="text-sm font-bold">All clear — no open waiter calls!</p>
                <p className="text-xs text-[var(--text-muted)]">New alerts ring live here instantly.</p>
              </div>
            ) : (
              visibleCalls.map((call) => {
                const meta = WAITER_REASON_META[call.reason] ?? { label: call.reason, short: call.reason };
                const isOpen = call.status === "OPEN";
                return (
                  <div
                    key={call.id}
                    className={`rounded-3xl border-2 p-4 space-y-3 ${
                      isOpen
                        ? "alert-pulse border-[var(--status-urgent)]/50 bg-[var(--status-urgent-bg)]"
                        : "border-[var(--status-warn)]/40 bg-[var(--status-warn-bg)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-extrabold">
                          Table {call.table.code} • {meta.label}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold">
                          <span className="inline-flex items-center gap-1">
                            {REASON_ICON[call.reason]}
                            {call.table.label}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Clock className="h-3.5 w-3.5" />
                            {formatElapsed(call.createdAt)}
                          </span>
                          {call.claimedByName && (
                            <span className="rounded-full bg-[var(--text-primary)] px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--bg-surface)]">
                              Claimed by {call.claimedByName}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {call.note && (
                      <p className="text-xs font-medium opacity-90">{call.note}</p>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCallAction(call.id, "ACKNOWLEDGED")}
                        className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-[var(--bg-surface)] text-xs font-extrabold text-[var(--text-primary)] shadow-sm"
                      >
                        <Check className="h-4 w-4" />
                        Claim &amp; Going
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCallAction(call.id, "RESOLVED")}
                        className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-[#15803D] text-xs font-extrabold text-white shadow-sm"
                      >
                        <CheckCheck className="h-4 w-4" />
                        Resolved
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === "orders" && (
          <div className="space-y-2.5">
            {orders.length === 0 ? (
              <div className="rounded-3xl card-surface p-10 text-center text-xs text-[var(--text-muted)]">
                No active orders right now.
              </div>
            ) : (
              orders.map((o) => (
                <div
                  key={o.id}
                  className={`rounded-2xl card-surface p-4 space-y-2 border-l-4 ${
                    o.status === "IN_PROCESS" || o.status === "PREPARING"
                      ? "border-l-[var(--accent)]"
                      : "border-l-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded-lg px-2 py-0.5 font-mono text-xs font-extrabold text-white"
                        style={{
                          background:
                            o.status === "IN_PROCESS" || o.status === "PREPARING"
                              ? "var(--accent)"
                              : "#6B6257",
                        }}
                      >
                        {o.tokenLabel}
                      </span>
                      <span className="font-mono text-xs font-extrabold">
                        {o.table?.code ?? "Takeaway"}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                      {o.status.replace("_", " ")}
                    </span>
                  </div>
                  <ul className="space-y-0.5 text-xs">
                    {o.items.map((i) => (
                      <li key={i.id}>
                        <strong className="font-mono text-[var(--accent)]">{i.quantity}×</strong>{" "}
                        {i.name}
                      </li>
                    ))}
                  </ul>
                  {o.notes && (
                    <p className="rounded-lg bg-[var(--status-warn-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--status-warn)]">
                      Note: {o.notes}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}
