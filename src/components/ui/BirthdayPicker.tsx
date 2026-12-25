"use client";

import React from "react";
import { Cake } from "lucide-react";

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

interface BirthdayPickerProps {
  day: string;
  month: string;
  onChange: (next: { day: string; month: string }) => void;
  label?: string;
}

export function BirthdayPicker({ day, month, onChange, label }: BirthdayPickerProps) {
  return (
    <div className="space-y-1">
      {label && (
        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
          <Cake className="h-3.5 w-3.5 text-[var(--accent)]" />
          {label}
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        <select
          value={day}
          onChange={(e) => onChange({ day: e.target.value, month })}
          aria-label="Birthday day"
          className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold"
        >
          <option value="">Day</option>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={String(d)}>
              {d}
            </option>
          ))}
        </select>
        <select
          value={month}
          onChange={(e) => onChange({ day, month: e.target.value })}
          aria-label="Birthday month"
          className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold"
        >
          <option value="">Month</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={String(i + 1)}>
              {m}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
