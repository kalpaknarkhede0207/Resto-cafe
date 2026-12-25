"use client";

import React from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { ArrowUpRight, Star, TrendingUp } from "lucide-react";
import type { AccountingSummaryDTO, RatingDTO } from "@/lib/types";
import { formatMoney } from "@/lib/format";

interface RatingsAccountingWidgetProps {
  accounting: AccountingSummaryDTO;
  ratings: RatingDTO[];
  currency: string;
  locale: string;
  onOpenAccounting: () => void;
}

export function RatingsAccountingWidget({
  accounting,
  ratings,
  currency,
  locale,
  onOpenAccounting,
}: RatingsAccountingWidgetProps) {
  const recent = ratings.slice(0, 2);
  const compactHours = accounting.hourlyRevenue.filter((h) => h.revenue > 0 || ["12p", "3p", "6p", "9p"].includes(h.hour));

  return (
    <section className="flex flex-col rounded-3xl card-surface p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--status-info-bg)] text-[var(--status-info)]">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold tracking-tight">Ratings & Poora Hisaab</h2>
            <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
              Today&apos;s profit, split & guest reviews
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenAccounting}
          className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold hover:border-[var(--accent)]"
        >
          Full P&amp;L
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Revenue</p>
          <p className="mt-0.5 font-mono text-sm font-extrabold tabular-nums">
            {formatMoney(accounting.totalRevenue, currency, locale)}
          </p>
        </div>
        <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Net Profit</p>
          <p
            className={`mt-0.5 font-mono text-sm font-extrabold tabular-nums ${
              accounting.netProfit >= 0 ? "text-[var(--status-ok)]" : "text-[var(--status-urgent)]"
            }`}
          >
            {formatMoney(accounting.netProfit, currency, locale)}
          </p>
        </div>
        <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Rating</p>
          <p className="mt-0.5 font-mono text-sm font-extrabold tabular-nums inline-flex items-center gap-1">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {accounting.avgRating > 0 ? accounting.avgRating.toFixed(1) : "—"}
          </p>
        </div>
      </div>

      {/* Mini Payment Breakdown Pills */}
      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] font-bold tabular-nums">
        <span className="rounded-full bg-[var(--status-ok-bg)] text-[var(--status-ok)] px-2 py-0.5">
          Cash {formatMoney(accounting.cashCollected, currency, locale)}
        </span>
        <span className="rounded-full bg-[var(--accent-soft)] text-[var(--accent)] px-2 py-0.5">
          UPI {formatMoney(accounting.upiCollected, currency, locale)}
        </span>
        <span className="rounded-full bg-[var(--status-warn-bg)] text-[var(--status-warn)] px-2 py-0.5">
          Udhaar {formatMoney(accounting.udhaarAdded, currency, locale)}
        </span>
      </div>

      {/* Mini Recharts Hourly Revenue */}
      <div className="mt-2.5 h-[88px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={compactHours.length > 0 ? compactHours : accounting.hourlyRevenue.slice(-6)}>
            <XAxis
              dataKey="hour"
              tick={{ fontSize: 10, fill: "var(--text-muted)" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "var(--bg-elevated)" }}
              contentStyle={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: 12,
                fontSize: 11,
              }}
              formatter={(v: number) => [formatMoney(v, currency, locale), "Sales"]}
            />
            <Bar dataKey="revenue" fill="var(--accent)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Latest ratings snippet */}
      <div className="mt-2 space-y-1.5 border-t border-dashed border-[var(--border-subtle)] pt-2">
        {recent.map((r) => (
          <div key={r.id} className="flex items-start justify-between gap-2 text-[11px]">
            <p className="text-[var(--text-muted)] line-clamp-1">
              <strong className="text-[var(--text-primary)]">{r.tableCode || "Guest"}:</strong>{" "}
              {r.comment || "Rated visit"}
            </p>
            <span className="inline-flex shrink-0 items-center gap-0.5 font-mono font-bold text-amber-500">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {r.stars}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
