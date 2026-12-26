"use client";

import React, { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, Plus, Star, Trash2 } from "lucide-react";
import type { AccountingSummaryDTO, RatingDTO, SerializedSettings } from "@/lib/types";
import { DrawerSheet } from "@/components/ui/DrawerSheet";
import { EXPENSE_CATEGORIES } from "@/lib/copy";
import { formatMoney } from "@/lib/format";
import { ZReportPanel } from "./ZReportPanel";

interface AccountingDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialAccounting: AccountingSummaryDTO;
  ratings: RatingDTO[];
  settings: SerializedSettings;
  onRefresh: () => void;
}

export function AccountingDrawer({
  open,
  onOpenChange,
  initialAccounting,
  ratings,
  settings,
  onRefresh,
}: AccountingDrawerProps) {
  const [drawerTab, setDrawerTab] = useState<"pnl" | "zreport">("pnl");
  const [range, setRange] = useState<"today" | "7d" | "30d">("today");
  const [data, setData] = useState<AccountingSummaryDTO>(initialAccounting);
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [expDesc, setExpDesc] = useState("");
  const [expAmt, setExpAmt] = useState("");
  const [expMode, setExpMode] = useState<"CASH" | "UPI" | "BANK">("CASH");

  const loadRange = async (r: "today" | "7d" | "30d") => {
    setRange(r);
    const res = await fetch(`/api/accounting?range=${r}`);
    if (res.ok) {
      const json = await res.json();
      setData(json.accounting);
    }
  };

  useEffect(() => {
    if (open) {
      setData(initialAccounting);
      if (range !== "today") void loadRange(range);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialAccounting]);

  const addExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(expAmt);
    if (!amount || !expDesc.trim()) return;
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: expCategory,
        description: expDesc.trim(),
        amount,
        mode: expMode,
      }),
    });
    if (res.ok) {
      setExpDesc("");
      setExpAmt("");
      await loadRange(range);
      onRefresh();
    }
  };

  const deleteExpense = async (id: string) => {
    await fetch(`/api/expenses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadRange(range);
    onRefresh();
  };

  return (
    <DrawerSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Poora Hisaab & Customer Ratings"
      description="Revenue, Cash/UPI/Udhaar split, expenses, peak hours & guest feedback"
      widthClass="sm:max-w-[700px]"
      headerRight={
        <a
          href="/api/accounting/export"
          className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-bold hover:border-[var(--accent)]"
        >
          <Download className="h-4 w-4" />
          CSV
        </a>
      }
    >
      <div className="space-y-5">
        {/* Drawer Tab Switch: P&L vs Day-End Z-Report */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-2xl bg-[var(--bg-elevated)] p-1 border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setDrawerTab("pnl")}
              className={`min-h-10 rounded-xl px-4 text-xs font-bold transition ${
                drawerTab === "pnl"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-muted)]"
              }`}
            >
              P&amp;L Overview
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab("zreport")}
              className={`min-h-10 rounded-xl px-4 text-xs font-bold transition ${
                drawerTab === "zreport"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-muted)]"
              }`}
            >
              Day-End Z-Report
            </button>
          </div>

          {drawerTab === "pnl" && (
            <div className="inline-flex rounded-2xl bg-[var(--bg-elevated)] p-1 border border-[var(--border-subtle)]">
              {(["today", "7d", "30d"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => void loadRange(r)}
                  className={`min-h-10 rounded-xl px-3 text-xs font-bold transition ${
                    range === r
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {r === "today" ? "Today" : r === "7d" ? "7d" : "30d"}
                </button>
              ))}
            </div>
          )}
        </div>

        {drawerTab === "zreport" ? (
          <ZReportPanel settings={settings} />
        ) : (
          <>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: "Total Sales", value: formatMoney(data.totalRevenue, settings.currencySymbol, settings.locale), tone: "" },
            { label: "Expenses", value: formatMoney(data.totalExpenses, settings.currencySymbol, settings.locale), tone: "text-[var(--status-urgent)]" },
            { label: "Net Profit", value: formatMoney(data.netProfit, settings.currencySymbol, settings.locale), tone: data.netProfit >= 0 ? "text-[var(--status-ok)]" : "text-[var(--status-urgent)]" },
            { label: "Avg Order", value: formatMoney(data.avgOrderValue, settings.currencySymbol, settings.locale), tone: "" },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{k.label}</p>
              <p className={`mt-1 font-mono text-base font-extrabold tabular-nums ${k.tone}`}>{k.value}</p>
            </div>
          ))}
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
            <p className="text-xs font-extrabold mb-2">Peak Dining Hours</p>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.hourlyRevenue}>
                  <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} width={36} />
                  <Tooltip
                    contentStyle={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 12, fontSize: 11 }}
                    formatter={(v: number) => [formatMoney(v, settings.currencySymbol, settings.locale), "Sales"]}
                  />
                  <Bar dataKey="revenue" fill="var(--accent)" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
            <p className="text-xs font-extrabold mb-2">Payment Split</p>
            <div className="h-44 flex items-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.paymentSplit.filter((p) => p.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={38}
                    outerRadius={62}
                    paddingAngle={4}
                  >
                    {data.paymentSplit.filter((p) => p.value > 0).map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: number) => [formatMoney(v, settings.currencySymbol, settings.locale), "Amount"]}
                    contentStyle={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 12, fontSize: 11 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1.5 pr-2 text-xs font-bold shrink-0">
                {data.paymentSplit.map((p) => (
                  <div key={p.name} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                    <span className="text-[var(--text-muted)]">{p.name}:</span>
                    <span className="font-mono tabular-nums">{formatMoney(p.value, settings.currencySymbol, settings.locale)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Expense Logger */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 space-y-3">
          <p className="text-xs font-extrabold">Log Expense</p>
          <form onSubmit={addExpense} className="flex flex-wrap gap-2">
            <select
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value)}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              required
              placeholder="Expense description"
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              className="h-10 flex-1 min-w-[140px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
            />
            <input
              required
              type="number"
              min={1}
              placeholder="Amount"
              value={expAmt}
              onChange={(e) => setExpAmt(e.target.value)}
              className="h-10 w-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-xs font-bold"
            />
            <select
              value={expMode}
              onChange={(e) => setExpMode(e.target.value as "CASH" | "UPI" | "BANK")}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-semibold"
            >
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK">Bank</option>
            </select>
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1 rounded-xl px-3 text-xs font-bold text-white"
              style={{ background: "var(--accent)" }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>

          <div className="max-h-40 overflow-y-auto space-y-1.5">
            {data.expenses.map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-xs">
                <div className="min-w-0">
                  <span className="font-bold">{e.description}</span>
                  <span className="ml-2 text-[10px] text-[var(--text-muted)]">{e.category} • {e.mode}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-bold text-[var(--status-urgent)]">
                    -{formatMoney(e.amount, settings.currencySymbol, settings.locale)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void deleteExpense(e.id)}
                    aria-label="Delete expense"
                    className="text-[var(--text-muted)] hover:text-[var(--status-urgent)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Guest Ratings Feed */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold">Customer Ratings Feed</p>
            <span className="inline-flex items-center gap-1 font-mono text-xs font-bold">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {data.avgRating > 0 ? data.avgRating.toFixed(1) : "—"} ({ratings.length})
            </span>
          </div>
          <div className="max-h-52 overflow-y-auto space-y-2">
            {ratings.map((r) => (
              <div key={r.id} className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold">{r.tableCode ? `Table ${r.tableCode}` : "Guest"}</span>
                  <span className="flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: r.stars }).map((_, i) => (
                      <Star key={i} className="h-3 w-3 fill-amber-400 text-amber-400" />
                    ))}
                  </span>
                </div>
                {r.comment && <p className="mt-1 text-[var(--text-muted)]">{r.comment}</p>}
              </div>
            ))}
          </div>
        </div>
          </>
        )}
      </div>
    </DrawerSheet>
  );
}
