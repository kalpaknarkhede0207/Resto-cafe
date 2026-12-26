"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Banknote, CheckCircle2, Lock, Printer, RefreshCw, Wallet } from "lucide-react";
import type { CashRegisterSessionDTO, SerializedSettings } from "@/lib/types";
import { formatMoney } from "@/lib/format";

interface ZReportPanelProps {
  settings: SerializedSettings;
}

export function ZReportPanel({ settings }: ZReportPanelProps) {
  const c = settings.currencySymbol;
  const loc = settings.locale;

  const [loading, setLoading] = useState(true);
  const [todayKey, setTodayKey] = useState("");
  const [session, setSession] = useState<CashRegisterSessionDTO | null>(null);
  const [history, setHistory] = useState<CashRegisterSessionDTO[]>([]);
  const [openingCash, setOpeningCash] = useState("2000");
  const [closingCash, setClosingCash] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/cash-register", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setTodayKey(json.todayKey || "");
        setSession(json.session || null);
        setHistory(json.history || []);
        if (json.session?.status === "OPEN" && !closingCash) {
          setClosingCash(String(json.session.expectedCash ?? 0));
        }
      }
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleOpen = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/cash-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ openingCash: Number(openingCash) || 0, note: note.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not open register");
        return;
      }
      setNote("");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleClose = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/cash-register/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          closingCashActual: Number(closingCash) || 0,
          note: note.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not close register");
        return;
      }
      setNote("");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const printReport = (s: CashRegisterSessionDTO) => {
    const win = window.open("", "_blank", "width=420,height=640");
    if (!win) return;
    const varLabel =
      s.variance === null
        ? "—"
        : s.variance === 0
        ? "EXACT (₹0)"
        : s.variance > 0
        ? `OVER +${formatMoney(s.variance, c, loc)}`
        : `SHORT ${formatMoney(s.variance, c, loc)}`;
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Z-Report ${s.dateKey}</title>
      <style>body{font-family:ui-monospace,monospace;max-width:340px;margin:20px auto;padding:16px;color:#111}
      h2{margin:0;text-align:center;font-size:16px}.muted{text-align:center;font-size:11px;color:#555}
      .hr{border-top:1px dashed #888;margin:10px 0}table{width:100%;font-size:12px;border-collapse:collapse}
      td{padding:4px 0}.r{text-align:right;font-weight:700}.big{font-size:14px}</style></head><body>
      <h2>${settings.name.replace(/</g, "&lt;")}</h2>
      <p class="muted">DAY-END Z-REPORT • ${s.dateKey}</p>
      <div class="hr"></div>
      <table>
        <tr><td>Status</td><td class="r">${s.status}</td></tr>
        <tr><td>Total Orders</td><td class="r">${s.totalOrders}</td></tr>
        <tr><td>Total Revenue</td><td class="r">${formatMoney(s.totalRevenue, c, loc)}</td></tr>
        <tr><td>Discounts Given</td><td class="r">-${formatMoney(s.totalDiscount, c, loc)}</td></tr>
        <tr><td>GST / Tax</td><td class="r">${formatMoney(s.totalTax, c, loc)}</td></tr>
      </table>
      <div class="hr"></div>
      <table>
        <tr><td>Cash Sales</td><td class="r">${formatMoney(s.cashSales, c, loc)}</td></tr>
        <tr><td>UPI Sales</td><td class="r">${formatMoney(s.upiSales, c, loc)}</td></tr>
        <tr><td>Udhaar Added</td><td class="r">${formatMoney(s.udhaarAdded, c, loc)}</td></tr>
      </table>
      <div class="hr"></div>
      <table>
        <tr><td>Opening Cash</td><td class="r">${formatMoney(s.openingCash, c, loc)}</td></tr>
        <tr><td>+ Cash Sales</td><td class="r">${formatMoney(s.cashSales, c, loc)}</td></tr>
        <tr><td>- Cash Expenses</td><td class="r">${formatMoney(s.cashExpenses, c, loc)}</td></tr>
        <tr class="big"><td>Expected Cash</td><td class="r">${formatMoney(s.expectedCash, c, loc)}</td></tr>
        <tr><td>Actual Counted</td><td class="r">${s.closingCashActual !== null ? formatMoney(s.closingCashActual, c, loc) : "—"}</td></tr>
        <tr class="big"><td>Variance</td><td class="r">${varLabel}</td></tr>
      </table>
      ${s.note ? `<div class="hr"></div><p style="font-size:11px">Note: ${s.note.replace(/</g, "&lt;")}</p>` : ""}
      <div class="hr"></div>
      <p class="muted">Printed ${new Date().toLocaleString(loc)}</p>
      <script>window.onload=()=>window.print();</script></body></html>`);
    win.document.close();
  };

  if (loading) {
    return (
      <div className="py-10 text-center text-xs font-semibold text-[var(--text-muted)]">
        Loading Cash Drawer &amp; Z-Report...
      </div>
    );
  }

  const liveVariance =
    session && session.status === "OPEN" && closingCash !== ""
      ? Math.round(((Number(closingCash) || 0) - session.expectedCash) * 100) / 100
      : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold">Day-End Z-Report ({todayKey})</h3>
          <p className="text-[11px] text-[var(--text-muted)]">
            Opening float + Cash sales − Cash expenses = Expected drawer cash
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-bold"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <p className="rounded-xl bg-[var(--status-urgent-bg)] px-3 py-2 text-xs font-bold text-[var(--status-urgent)]">
          {error}
        </p>
      )}

      {!session ? (
        <form
          onSubmit={handleOpen}
          className="rounded-2xl border border-dashed border-[var(--accent)]/50 bg-[var(--bg-elevated)] p-4 space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--accent)]">
            <Wallet className="h-4 w-4" />
            Open Today&apos;s Cash Drawer
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-[var(--text-muted)]">
                Opening Cash Float ({c})
              </span>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-sm font-bold"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-[var(--text-muted)]">
                Note (optional)
              </span>
              <input
                type="text"
                placeholder="Morning float verified"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-extrabold text-white"
            style={{ background: "var(--accent)" }}
          >
            <Banknote className="h-4 w-4" />
            {busy ? "Opening..." : "Open Cash Drawer for Today"}
          </button>
        </form>
      ) : (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                session.status === "CLOSED"
                  ? "bg-[var(--status-ok-bg)] text-[var(--status-ok)]"
                  : "bg-[var(--accent-soft)] text-[var(--accent)]"
              }`}
            >
              {session.status === "CLOSED" ? (
                <>
                  <Lock className="h-3 w-3" /> Closed Z-Report
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3 w-3" /> Register Open
                </>
              )}
            </span>
            <button
              type="button"
              onClick={() => printReport(session)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-bold hover:border-[var(--accent)]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Closeout
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { label: "Opening Cash", val: formatMoney(session.openingCash, c, loc), cls: "" },
              { label: "+ Cash Sales", val: formatMoney(session.cashSales, c, loc), cls: "text-[var(--status-ok)]" },
              { label: "− Cash Expenses", val: formatMoney(session.cashExpenses, c, loc), cls: "text-[var(--status-urgent)]" },
              { label: "Expected Cash", val: formatMoney(session.expectedCash, c, loc), cls: "text-[var(--accent)]" },
            ].map((k) => (
              <div key={k.label} className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
                <p className="text-[10px] font-bold text-[var(--text-muted)]">{k.label}</p>
                <p className={`mt-0.5 font-mono text-sm font-extrabold tabular-nums ${k.cls}`}>{k.val}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 text-[11px] font-bold tabular-nums">
            <span className="rounded-full bg-[var(--bg-surface)] px-2.5 py-1 border border-[var(--border-subtle)]">
              Orders: {session.totalOrders}
            </span>
            <span className="rounded-full bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-1">
              UPI: {formatMoney(session.upiSales, c, loc)}
            </span>
            <span className="rounded-full bg-[var(--status-warn-bg)] text-[var(--status-warn)] px-2.5 py-1">
              Udhaar: {formatMoney(session.udhaarAdded, c, loc)}
            </span>
            <span className="rounded-full bg-[var(--bg-surface)] px-2.5 py-1 border border-[var(--border-subtle)]">
              GST: {formatMoney(session.totalTax, c, loc)}
            </span>
          </div>

          {session.status === "OPEN" ? (
            <form onSubmit={handleClose} className="space-y-3 pt-2 border-t border-dashed border-[var(--border-subtle)]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">
                    Actual Cash Counted in Drawer ({c})
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={closingCash}
                    onChange={(e) => setClosingCash(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-sm font-bold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">
                    Closeout Note
                  </span>
                  <input
                    type="text"
                    placeholder="Reason if short/over..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
                  />
                </label>
              </div>

              {liveVariance !== null && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs font-extrabold ${
                    liveVariance === 0
                      ? "bg-[var(--status-ok-bg)] text-[var(--status-ok)]"
                      : liveVariance > 0
                      ? "bg-[var(--status-info-bg)] text-[var(--status-info)]"
                      : "bg-[var(--status-urgent-bg)] text-[var(--status-urgent)]"
                  }`}
                >
                  Variance:{" "}
                  {liveVariance === 0
                    ? "Exact Match (₹0)"
                    : liveVariance > 0
                    ? `Over +${formatMoney(liveVariance, c, loc)}`
                    : `Short ${formatMoney(liveVariance, c, loc)}`}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-extrabold text-white"
                style={{ background: "#15803D" }}
              >
                <Lock className="h-4 w-4" />
                {busy ? "Closing Day..." : "Close Day & Save Z-Report"}
              </button>
            </form>
          ) : (
            <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>
                Counted:{" "}
                <strong className="font-mono">
                  {formatMoney(session.closingCashActual ?? 0, c, loc)}
                </strong>
              </span>
              <span
                className={`font-mono font-extrabold ${
                  (session.variance ?? 0) === 0
                    ? "text-[var(--status-ok)]"
                    : (session.variance ?? 0) > 0
                    ? "text-[var(--status-info)]"
                    : "text-[var(--status-urgent)]"
                }`}
              >
                Variance:{" "}
                {(session.variance ?? 0) === 0
                  ? "EXACT"
                  : (session.variance ?? 0) > 0
                  ? `+${formatMoney(session.variance ?? 0, c, loc)}`
                  : formatMoney(session.variance ?? 0, c, loc)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Past 14 Days Closed Z-Reports */}
      {history.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Recent Closed Z-Reports
          </p>
          <div className="space-y-1.5">
            {history.map((h) => (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-mono font-extrabold">{h.dateKey}</span>
                  <span className="text-[var(--text-muted)] ml-2">
                    {h.totalOrders} orders • {formatMoney(h.totalRevenue, c, loc)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono text-[11px] font-bold ${
                      (h.variance ?? 0) === 0
                        ? "text-[var(--status-ok)]"
                        : "text-[var(--status-warn)]"
                    }`}
                  >
                    Var: {formatMoney(h.variance ?? 0, c, loc)}
                  </span>
                  <button
                    type="button"
                    onClick={() => printReport(h)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[10px] font-bold"
                  >
                    Print
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
