"use client";

import React from "react";
import { Cake, MessageCircle, Wallet, ArrowUpRight } from "lucide-react";
import type { CustomerDTO, SerializedSettings } from "@/lib/types";
import { formatMoney, isBirthdaySoon } from "@/lib/format";
import { buildWhatsAppLink } from "@/lib/whatsapp";

interface UdhaarBirthdaysWidgetProps {
  customers: CustomerDTO[];
  settings: SerializedSettings;
  onOpenLedger: (customer?: CustomerDTO) => void;
}

export function UdhaarBirthdaysWidget({
  customers,
  settings,
  onOpenLedger,
}: UdhaarBirthdaysWidgetProps) {
  const totalDue = customers.reduce((s, c) => s + c.udhaarDue, 0);
  const debtors = customers.filter((c) => c.udhaarDue > 0).slice(0, 3);
  const birthdays = customers
    .map((c) => ({ c, b: isBirthdaySoon(c.birthday, 7) }))
    .filter((x) => x.b.soon)
    .sort((a, b) => (a.b.daysUntil ?? 99) - (b.b.daysUntil ?? 99))
    .slice(0, 2);

  return (
    <section className="flex flex-col rounded-3xl card-surface p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--status-warn-bg)] text-[var(--status-warn)]">
            <Wallet className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold tracking-tight">Udhaar & Birthdays</h2>
            <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {formatMoney(totalDue, settings.currencySymbol, settings.locale)} pending across{" "}
              {customers.filter((c) => c.udhaarDue > 0).length} guests
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpenLedger()}
          className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold hover:border-[var(--accent)]"
        >
          Ledger
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Top Udhaar accounts */}
      <div className="space-y-2">
        {debtors.map((c) => {
          const waUrl = buildWhatsAppLink({
            phone: c.phone,
            template: settings.whatsappUdhaarTpl,
            vars: {
              name: c.name,
              restaurant: settings.name,
              amount: formatMoney(c.udhaarDue, settings.currencySymbol, settings.locale),
            },
          });
          return (
            <div
              key={c.id}
              className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2"
            >
              <button
                type="button"
                onClick={() => onOpenLedger(c)}
                className="min-w-0 text-left flex-1"
              >
                <p className="text-xs font-bold truncate">{c.name}</p>
                <p className="font-mono text-[10px] text-[var(--text-muted)]">{c.phone}</p>
              </button>
              <span className="font-mono text-xs font-extrabold text-[var(--status-urgent)] tabular-nums">
                {formatMoney(c.udhaarDue, settings.currencySymbol, settings.locale)}
              </span>
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                title="Send WhatsApp Udhaar reminder"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#16A34A] text-white transition hover:bg-[#15803D]"
              >
                <MessageCircle className="h-4 w-4" />
              </a>
            </div>
          );
        })}
        {debtors.length === 0 && (
          <p className="rounded-xl border border-dashed border-[var(--border-strong)] p-3 text-center text-xs text-[var(--text-muted)]">
            Zero pending Udhaar!
          </p>
        )}
      </div>

      {/* Upcoming Birthdays */}
      {birthdays.length > 0 && (
        <div className="mt-3 pt-3 border-t border-dashed border-[var(--border-subtle)] space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
            <Cake className="h-3 w-3 text-[var(--accent)]" />
            Upcoming Birthdays (Next 7 Days)
          </p>
          {birthdays.map(({ c, b }) => {
            const waBirthday = buildWhatsAppLink({
              phone: c.phone,
              template: settings.whatsappBirthdayTpl,
              vars: { name: c.name, restaurant: settings.name },
            });
            return (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-bold text-[var(--text-primary)]">{c.name}</span>{" "}
                  <span className="font-semibold text-[var(--accent)]">• {b.label}</span>
                </div>
                <a
                  href={waBirthday}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 text-[10px] font-bold text-white"
                >
                  <MessageCircle className="h-3 w-3" />
                  Wish
                </a>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
