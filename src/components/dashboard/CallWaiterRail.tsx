"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BellRing, Check, CheckCheck, Clock, Droplets, Receipt, Utensils, HelpCircle } from "lucide-react";
import type { WaiterCallDTO } from "@/lib/types";
import { WAITER_REASON_META } from "@/lib/copy";
import { formatElapsed } from "@/lib/format";

interface CallWaiterRailProps {
  calls: WaiterCallDTO[];
  tick: number;
  onUpdate: (id: string, status: "ACKNOWLEDGED" | "RESOLVED") => void;
}

const REASON_ICON: Record<string, React.ReactNode> = {
  WATER: <Droplets className="h-4 w-4" />,
  BILL: <Receipt className="h-4 w-4" />,
  CUTLERY: <Utensils className="h-4 w-4" />,
  HELP: <HelpCircle className="h-4 w-4" />,
};

export function CallWaiterRail({ calls, tick: _tick, onUpdate }: CallWaiterRailProps) {
  void _tick;
  if (calls.length === 0) return null;

  return (
    <div className="mb-3 space-y-2">
      <AnimatePresence initial={false}>
        {calls.map((call) => {
          const isOpen = call.status === "OPEN";
          const meta = WAITER_REASON_META[call.reason] ?? { label: call.reason, short: call.reason };
          return (
            <motion.div
              key={call.id}
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.22 }}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 ${
                isOpen
                  ? "alert-pulse border-[var(--status-urgent)]/40 bg-[var(--status-urgent-bg)] text-[var(--status-urgent)]"
                  : "border-[var(--status-warn)]/40 bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/75 dark:bg-black/25">
                  <BellRing className={`h-5 w-5 ${isOpen ? "animate-bounce" : ""}`} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold tracking-tight">
                      Call Waiter • {call.table.code}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/70 dark:bg-black/25 px-2.5 py-0.5 text-xs font-bold">
                      {REASON_ICON[call.reason]}
                      {meta.label}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums opacity-85">
                      <Clock className="h-3 w-3" />
                      {formatElapsed(call.createdAt)}
                    </span>
                    {call.claimedByName && (
                      <span className="rounded-full bg-[var(--text-primary)] px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--bg-surface)]">
                        Claimed by {call.claimedByName}
                      </span>
                    )}
                  </div>
                  {call.note && (
                    <p className="text-xs opacity-90 truncate mt-0.5">{call.note}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isOpen && (
                  <button
                    type="button"
                    onClick={() => onUpdate(call.id, "ACKNOWLEDGED")}
                    className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-white/90 dark:bg-black/35 px-3.5 text-xs font-bold text-[var(--text-primary)] transition hover:bg-white"
                  >
                    <Check className="h-4 w-4" />
                    Acknowledge
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onUpdate(call.id, "RESOLVED")}
                  className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-[var(--text-primary)] px-4 text-xs font-bold text-[var(--bg-surface)] transition hover:opacity-90"
                >
                  <CheckCheck className="h-4 w-4" />
                  Resolve
                </button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
