"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Delete,
  KeyRound,
  Lock,
  Mail,
  Moon,
  QrCode,
  ShieldCheck,
  Sparkles,
  Sun,
  UtensilsCrossed,
} from "lucide-react";
import { useTheme } from "./ThemeProvider";

interface LoginClientProps {
  brandName: string;
  tagline: string;
  monogram: string;
  accentPreset: string;
  defaultEmail: string;
  showDemoHints?: boolean;
}

export function LoginClient({
  brandName,
  tagline,
  monogram,
  accentPreset,
  defaultEmail,
  showDemoHints = false,
}: LoginClientProps) {
  const router = useRouter();
  const { theme, toggleTheme, setAccent } = useTheme();
  const [mode, setMode] = useState<"pin" | "password">("pin");
  const [pin, setPin] = useState("");
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    setAccent(accentPreset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accentPreset]);

  const submitPin = async (value: string) => {
    if (value.length !== 4 || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "pin", pin: value }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Incorrect PIN");
        setPin("");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Network error. Please retry.");
      setPin("");
    } finally {
      setLoading(false);
    }
  };

  const handleDigit = (d: string) => {
    if (pin.length >= 4 || loading) return;
    const next = pin + d;
    setPin(next);
    setError(null);
    if (next.length === 4) {
      void submitPin(next);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "password", email, password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Invalid credentials");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Left Brand Showcase */}
      <div className="relative flex-1 flex flex-col justify-between p-8 lg:p-14 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full opacity-20 blur-3xl"
          style={{ background: "var(--accent)" }}
        />
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-2xl text-sm font-extrabold tracking-tight text-white shadow-sm"
              style={{ background: "var(--accent)" }}
            >
              {monogram}
            </div>
            <div>
              <p className="text-lg font-extrabold tracking-tight leading-tight">{brandName}</p>
              <p className="text-xs text-[var(--text-muted)]">{tagline}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
          >
            {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </div>

        <div className="relative z-10 my-10 max-w-lg">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent)]">
            <Sparkles className="h-3.5 w-3.5" />
            All 8 Operations • Single Command Screen
          </div>
          <h1 className="mt-5 text-3xl lg:text-5xl font-extrabold tracking-tight leading-[1.1]">
            Run every table, order & rupee with calm precision.
          </h1>
          <p className="mt-4 text-sm lg:text-base text-[var(--text-muted)] leading-relaxed">
            Live Table QR ordering, Kitchen KOT bumping, dynamic UPI billing, Customer Udhaar & birthdays, Call Waiter alerts, offers, stamp loyalty, and full accounting — crafted for fast service.
          </p>

          <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              "QR Ordering",
              "Live Orders",
              "Kitchen KOT",
              "UPI Billing",
              "Udhaar Ledger",
              "Call Waiter",
              "Stamp Offers",
              "Poora Hisaab",
            ].map((label) => (
              <div
                key={label}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs font-semibold text-[var(--text-primary)]"
              >
                {label}
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[var(--status-ok)]" />
            White-label customizable
          </span>
          <Link
            href="/t/T-01"
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)] hover:underline"
          >
            <QrCode className="h-4 w-4" />
            Preview Guest QR Menu (/t/T-01)
          </Link>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="flex w-full lg:w-[490px] items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="w-full max-w-sm rounded-3xl card-surface p-6 sm:p-7"
        >
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <UtensilsCrossed className="h-3.5 w-3.5 text-[var(--accent)]" />
            Owner Admin Access
          </div>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight">Sign in to Dashboard</h2>

          {/* Mode Tabs */}
          <div className="mt-5 grid grid-cols-2 rounded-2xl bg-[var(--bg-elevated)] p-1 border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => {
                setMode("pin");
                setError(null);
              }}
              className={`min-h-11 rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 ${
                mode === "pin"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-muted)]"
              }`}
            >
              <KeyRound className="h-4 w-4" />
              4-Digit PIN
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("password");
                setError(null);
              }}
              className={`min-h-11 rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 ${
                mode === "password"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-muted)]"
              }`}
            >
              <Lock className="h-4 w-4" />
              Password
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-xl bg-[var(--status-urgent-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--status-urgent)]">
              {error}
            </div>
          )}

          {mode === "pin" ? (
            <div className="mt-6">
              {/* 4-dot display */}
              <div className="flex justify-center gap-4 mb-6">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className={`h-4 w-4 rounded-full border-2 transition-all ${
                      idx < pin.length
                        ? "border-[var(--accent)] bg-[var(--accent)] scale-110"
                        : "border-[var(--border-strong)] bg-transparent"
                    }`}
                  />
                ))}
              </div>

              {/* Touch-first 48px+ keypad */}
              <div className="grid grid-cols-3 gap-2.5">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDigit(d)}
                    className="h-14 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono text-xl font-bold transition hover:border-[var(--accent)] active:scale-95 disabled:opacity-50"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPin("")}
                  className="h-14 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Clear
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDigit("0")}
                  className="h-14 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono text-xl font-bold transition hover:border-[var(--accent)] active:scale-95 disabled:opacity-50"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={() => setPin((p) => p.slice(0, -1))}
                  aria-label="Backspace"
                  className="h-14 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <Delete className="h-5 w-5" />
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">Admin Email</label>
                <div className="relative mt-1.5">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pl-10 pr-3 text-sm outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">Password</label>
                <div className="relative mt-1.5">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pl-10 pr-3 text-sm outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="h-12 w-full rounded-xl text-sm font-bold text-white transition active:scale-[0.98] disabled:opacity-60"
                style={{ background: "var(--accent)" }}
              >
                {loading ? "Signing in..." : "Unlock Admin Dashboard"}
              </button>
            </form>
          )}

          {showDemoHints && (
            <div className="mt-5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-[11px] text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--text-primary)]">Default demo credentials:</span>{" "}
              PIN <span className="font-mono font-bold text-[var(--accent)]">1234</span> or{" "}
              <span className="font-mono">admin@restaurant.local</span> /{" "}
              <span className="font-mono">Admin@123</span>. Change anytime in Settings.
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
