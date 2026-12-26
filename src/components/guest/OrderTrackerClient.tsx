"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  Download,
  Droplets,
  ExternalLink,
  HelpCircle,
  Moon,
  Receipt,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Utensils,
  Volume2,
  VolumeX,
  Wallet,
} from "lucide-react";
import { DrawerSheet } from "@/components/ui/DrawerSheet";
import { BirthdayPicker } from "@/components/ui/BirthdayPicker";
import { ConfettiBurst, ReviewThankYouBurst } from "./CelebrationMotion";
import { WaitingLounge } from "./WaitingLounge";
import { useTheme } from "@/components/ThemeProvider";
import { formatMoney } from "@/lib/format";

interface TrackerOrder {
  id: string;
  orderNumber: number;
  kotNumber: number;
  status: "AWAITING_PAYMENT" | "QUEUED" | "IN_PROCESS" | "DELIVERED" | "CANCELLED";
  paymentStatus: string;
  paymentMode: string | null;
  utrRef: string | null;
  queueToken: number | null;
  tokenLabel: string;
  queuePosition: number;
  ordersAhead: number;
  etaMin: number;
  etaMax: number;
  warmMessage: string;
  subtotal: number;
  discountAmt: number;
  taxAmt: number;
  total: number;
  notes: string | null;
  guestName: string;
  customerPhone?: string | null;
  hasBirthday?: boolean;
  table: { id: string; code: string; label: string } | null;
  items: { id: string; name: string; quantity: number; lineTotal: number }[];
}

interface TrackerData {
  order: TrackerOrder;
  restaurant: {
    name: string;
    tagline: string;
    monogram: string;
    accentPreset: string;
    currencySymbol: string;
    locale: string;
    upiId: string;
    upiPayeeName: string;
    gstEnabled: boolean;
    gstPercent: number;
    googleReviewEnabled?: boolean;
    googleReviewUrl?: string | null;
    googleReviewMinStars?: number;
  };
  payment: {
    upiUri: string;
    upiQrDataUrl: string | null;
  };
  queueSummary: {
    totalActive: number;
    inProcessCount: number;
  };
}

function playGuestAlert(delivered: boolean) {
  try {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(delivered ? [150, 70, 150, 70, 220] : [120, 60, 120]);
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = delivered ? [523.25, 659.25, 783.99] : [587.33, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.14);
      gain.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.36);
    });
  } catch {
    // autoplay may be blocked until first tap
  }
}

export function OrderTrackerClient({
  tableCode,
  orderId,
}: {
  tableCode: string;
  orderId: string;
}) {
  const { theme, toggleTheme, setAccent } = useTheme();
  const [data, setData] = useState<TrackerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [utrRef, setUtrRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const soundRef = useRef(true);
  const prevStatusRef = useRef<string | null>(null);

  const [waiterOpen, setWaiterOpen] = useState(false);
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState("");
  const [rated, setRated] = useState(false);
  const [bdayPhone, setBdayPhone] = useState("");
  const [bdayDay, setBdayDay] = useState("");
  const [bdayMonth, setBdayMonth] = useState("");
  const [bdaySaved, setBdaySaved] = useState(false);
  const [showOrderBurst, setShowOrderBurst] = useState(false);
  const [showPaymentBurst, setShowPaymentBurst] = useState(false);
  const [showReviewBurst, setShowReviewBurst] = useState(false);
  const [waiterNoticeSeen, setWaiterNoticeSeen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem("ros-waiter-notice-seen")) setWaiterNoticeSeen(true);
    } catch {}
  }, []);

  // FIX: Wait until order finishes loading before playing Order Received burst!
  useEffect(() => {
    if (loading || !data) return;
    if (typeof window !== "undefined" && window.location.search.includes("fresh=1")) {
      setShowOrderBurst(true);
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, "", cleanUrl);
    }
  }, [loading, data]);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? null : p)), 3200);
  };

  const loadOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/public/orders/${orderId}`, { cache: "no-store" });
      if (!res.ok) {
        setError("Order not found.");
        return;
      }
      const next = (await res.json()) as TrackerData;
      setAccent(next.restaurant.accentPreset);

      const prev = prevStatusRef.current;
      const cur = next.order.status;
      if (prev && prev !== cur) {
        if (cur === "IN_PROCESS") {
          if (soundRef.current) playGuestAlert(false);
          flash("Your order is now being prepared!");
        } else if (cur === "DELIVERED") {
          if (soundRef.current) playGuestAlert(true);
          flash("Order delivered — enjoy your meal!");
        }
      }
      prevStatusRef.current = cur;
      setData(next);
    } catch {
      setError("Could not load your order.");
    } finally {
      setLoading(false);
    }
  }, [orderId, setAccent]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  // Real-time SSE live updates
  useEffect(() => {
    const es = new EventSource(`/api/public/orders/${orderId}/stream`);
    es.onmessage = () => {
      void loadOrder();
    };
    return () => es.close();
  }, [orderId, loadOrder]);

  const confirmPayment = async (method: "UPI" | "CASH") => {
    setBusy(true);
    try {
      const res = await fetch(`/api/public/orders/${orderId}/confirm-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method,
          utrRef: method === "UPI" && utrRef.trim() ? utrRef.trim() : undefined,
        }),
      });
      if (res.ok) {
        if (soundRef.current) playGuestAlert(false);
        setShowPaymentBurst(true);
        await loadOrder();
      } else {
        flash("Could not confirm payment. Please retry.");
      }
    } finally {
      setBusy(false);
    }
  };

  const sendWaiterCall = async (reason: "WATER" | "BILL" | "CUTLERY" | "HELP") => {
    setBusy(true);
    try {
      const res = await fetch("/api/public/waiter-calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tableCode, reason }),
      });
      if (res.ok) {
        setWaiterOpen(false);
        flash("Waiter notified — arriving shortly!");
      }
    } finally {
      setBusy(false);
    }
  };

  const submitRating = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/public/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableCode,
          orderId,
          stars,
          comment: comment.trim() || undefined,
        }),
      });
      if (res.ok) {
        setRated(true);
        setShowReviewBurst(true);
      }
    } finally {
      setBusy(false);
    }
  };

  const submitBirthdayClub = async (e: React.FormEvent) => {
    e.preventDefault();
    const usePhone = bdayPhone.trim() || order?.customerPhone || "";
    if (!usePhone || !bdayDay || !bdayMonth) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/public/orders/${orderId}/birthday`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: order?.guestName,
          phone: usePhone,
          birthdayDay: Number(bdayDay),
          birthdayMonth: Number(bdayMonth),
        }),
      });
      if (res.ok) {
        setBdaySaved(true);
        flash("Birthday saved! Watch for a treat on your special day.");
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-muted)] text-sm font-semibold">
        Loading your order...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] p-6 text-center">
        <div className="rounded-3xl card-surface p-8 max-w-sm space-y-4">
          <h1 className="text-lg font-extrabold">Order Unavailable</h1>
          <p className="text-xs text-[var(--text-muted)]">{error}</p>
          <Link
            href={`/t/${encodeURIComponent(tableCode)}`}
            className="inline-flex h-11 items-center justify-center rounded-xl px-5 text-xs font-extrabold text-white"
            style={{ background: "var(--accent)" }}
          >
            Back to Menu
          </Link>
        </div>
      </div>
    );
  }

  const { order, restaurant, payment } = data;
  const currency = restaurant.currencySymbol;
  const locale = restaurant.locale;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-32">
      <div className="mx-auto max-w-md">
        {/* Sticky Header */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                href={`/t/${encodeURIComponent(tableCode)}`}
                aria-label="Back to menu"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div className="min-w-0">
                <h1 className="text-sm font-extrabold tracking-tight truncate">
                  {restaurant.name}
                </h1>
                <p className="text-[11px] font-semibold text-[var(--accent)]">
                  {order.table?.code ?? tableCode.toUpperCase()} • Order #{order.orderNumber}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSoundOn((s) => !s)}
                aria-label="Toggle alerts"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
              >
                {soundOn ? <Volume2 className="h-4 w-4 text-[var(--accent)]" /> : <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />}
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </header>

        <main className="px-4 pt-4 space-y-4">
          <AnimatePresence mode="wait">
            {/* STAGE A: UPI PAYMENT QR REDIRECT */}
            {order.status === "AWAITING_PAYMENT" && (
              <motion.div
                key="payment"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="space-y-4"
              >
                <div className="rounded-3xl card-surface p-5 text-center">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-extrabold text-[var(--accent)]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Step 2 of 2 • Complete Payment
                  </div>

                  <h2 className="mt-3 text-xl font-extrabold tracking-tight">
                    Scan & Pay to Join Queue
                  </h2>
                  <p className="mt-1 font-mono text-3xl font-extrabold tabular-nums text-[var(--accent)]">
                    {formatMoney(order.total, currency, locale)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    Paying directly to <strong>{restaurant.upiPayeeName}</strong>
                  </p>

                  {payment.upiQrDataUrl && (
                    <div className="mx-auto mt-4 flex w-fit flex-col items-center rounded-2xl border-2 border-[var(--border-subtle)] bg-white p-3 shadow-sm">
                      <img
                        src={payment.upiQrDataUrl}
                        alt="Owner UPI Payment QR"
                        className="h-52 w-52 rounded-xl"
                      />
                      <span className="mt-2 font-mono text-xs font-bold text-neutral-700">
                        {restaurant.upiId}
                      </span>
                    </div>
                  )}

                  {/* 1-Tap UPI App Redirect */}
                  <a
                    href={payment.upiUri}
                    className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold text-white shadow-md transition active:scale-[0.98]"
                    style={{ background: "var(--accent)" }}
                  >
                    <ExternalLink className="h-4 w-4" />
                    Pay via GPay / PhonePe / Paytm
                  </a>

                  <div className="mt-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-left">
                    <label className="text-[11px] font-bold text-[var(--text-muted)]">
                      Last 4 digits of UPI Ref / UTR (optional — speeds verification)
                    </label>
                    <input
                      type="text"
                      maxLength={12}
                      value={utrRef}
                      onChange={(e) => setUtrRef(e.target.value)}
                      placeholder="e.g. 4821"
                      className="mt-1.5 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-sm font-bold tracking-wider outline-none focus:border-[var(--accent)]"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void confirmPayment("UPI")}
                    className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] text-sm font-extrabold text-white shadow-md transition active:scale-[0.98] disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    {busy ? "Joining Queue..." : "I've Paid — Get My Queue #"}
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void confirmPayment("CASH")}
                    className="mt-2.5 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-bold text-[var(--text-primary)]"
                  >
                    <Wallet className="h-4 w-4 text-[var(--status-warn)]" />
                    Pay Cash at Counter Instead
                  </button>
                </div>
              </motion.div>
            )}

            {/* STAGE B1: QUEUED */}
            {order.status === "QUEUED" && (
              <motion.div
                key="queued"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, y: -12 }}
                className="rounded-3xl card-surface p-6 text-center space-y-4"
              >
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--status-warn-bg)] px-3.5 py-1 text-xs font-extrabold text-[var(--status-warn)]">
                  <Clock className="h-3.5 w-3.5" />
                  Queued Live • Token {order.tokenLabel}
                </div>

                <div className="mx-auto flex h-28 w-28 flex-col items-center justify-center rounded-full border-4 border-[var(--accent)] bg-[var(--accent-soft)]">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--accent)]">
                    In Line
                  </span>
                  <span className="font-mono text-4xl font-extrabold leading-none text-[var(--accent)]">
                    #{order.queuePosition}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-xl font-extrabold tracking-tight">
                    You&apos;re in the queue!
                  </h2>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                    {order.warmMessage}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Orders Ahead
                    </p>
                    <p className="mt-0.5 font-mono text-xl font-extrabold tabular-nums">
                      {order.ordersAhead}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Est. Wait
                    </p>
                    <p className="mt-0.5 font-mono text-xl font-extrabold tabular-nums text-[var(--accent)]">
                      {order.etaMin}–{order.etaMax}m
                    </p>
                  </div>
                </div>

                {/* 3-step live progress */}
                <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold pt-1">
                  <div className="rounded-xl bg-[var(--accent)] py-2 text-white">Queued</div>
                  <div className="rounded-xl bg-[var(--bg-elevated)] py-2 text-[var(--text-muted)]">Processing</div>
                  <div className="rounded-xl bg-[var(--bg-elevated)] py-2 text-[var(--text-muted)]">Delivered</div>
                </div>
              </motion.div>
            )}

            {/* STAGE B2: IN PROCESS (Warm pulsing card!) */}
            {order.status === "IN_PROCESS" && (
              <motion.div
                key="in-process"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, y: -12 }}
                className="rounded-3xl border-2 border-[var(--accent)] bg-[var(--accent-soft)] p-6 text-center space-y-4 shadow-lg"
              >
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3.5 py-1 text-xs font-extrabold text-[var(--accent)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Token {order.tokenLabel} • Now Processing
                </div>

                <div
                  className="mx-auto flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg"
                  style={{ background: "var(--accent)" }}
                >
                  <ChefHat className="h-12 w-12 animate-bounce" />
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-2xl font-extrabold tracking-tight">
                    Processing your order — please wait!
                  </h2>
                  <p className="text-sm leading-relaxed text-[var(--text-primary)]/85">
                    {order.warmMessage}
                  </p>
                </div>

                <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-4 py-1.5 text-xs font-bold tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Est. ready in ~{order.etaMin}–{order.etaMax} min
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold pt-1">
                  <div className="rounded-xl bg-[var(--accent)]/80 py-2 text-white">Queued ✓</div>
                  <div className="rounded-xl bg-[var(--accent)] py-2 text-white ring-2 ring-white/50">Processing</div>
                  <div className="rounded-xl bg-[var(--bg-surface)]/80 py-2 text-[var(--text-muted)]">Delivered</div>
                </div>
              </motion.div>
            )}

            {/* STAGE B3: DELIVERED (Celebration + Instant Rating!) */}
            {order.status === "DELIVERED" && (
              <motion.div
                key="delivered"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-4"
              >
                <div className="rounded-3xl border-2 border-[var(--status-ok)] bg-[var(--status-ok-bg)] p-6 text-center space-y-3">
                  <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[var(--status-ok)] text-white shadow-md">
                    <CheckCircle2 className="h-11 w-11" />
                  </div>
                  <span className="inline-block rounded-full bg-white/80 dark:bg-black/25 px-3 py-0.5 font-mono text-xs font-extrabold text-[var(--status-ok)]">
                    Token {order.tokenLabel} • Delivered
                  </span>
                  <h2 className="text-2xl font-extrabold tracking-tight text-[var(--status-ok)]">
                    Enjoy your order!
                  </h2>
                  <p className="text-sm text-[var(--text-primary)]/85 leading-relaxed">
                    {order.warmMessage}
                  </p>
                </div>

                {/* Embedded Instant Rating Card */}
                {!rated ? (
                  <form onSubmit={submitRating} className="rounded-3xl card-surface p-5 space-y-3">
                    <h3 className="text-sm font-extrabold text-center">
                      How was your experience?
                    </h3>
                    <div className="flex justify-center gap-2">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setStars(n)}
                          className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                        >
                          <Star
                            className={`h-6 w-6 ${
                              n <= stars ? "fill-amber-400 text-amber-400" : "text-[var(--text-muted)]"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Leave a quick note for the owner (optional)..."
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="flex min-h-12 w-full items-center justify-center rounded-2xl text-sm font-extrabold text-white"
                      style={{ background: "var(--accent)" }}
                    >
                      Submit Rating
                    </button>
                  </form>
                ) : (
                  <div className="rounded-2xl card-surface p-4 text-center text-xs font-bold text-[var(--status-ok)]">
                    Thank you! Your {stars}-star rating was sent to the owner.
                  </div>
                )}

                {/* Optional Birthday Club opt-in */}
                {!order.hasBirthday && !bdaySaved && (
                  <form onSubmit={submitBirthdayClub} className="rounded-3xl card-surface p-4 space-y-2.5">
                    <p className="text-xs font-extrabold">
                      Join our Birthday Club — get a free treat!
                    </p>
                    {!order.customerPhone && (
                      <input
                        type="tel"
                        required
                        placeholder="10-digit WhatsApp mobile number"
                        value={bdayPhone}
                        onChange={(e) => setBdayPhone(e.target.value)}
                        className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 font-mono text-xs"
                      />
                    )}
                    <BirthdayPicker
                      day={bdayDay}
                      month={bdayMonth}
                      onChange={({ day, month }) => {
                        setBdayDay(day);
                        setBdayMonth(month);
                      }}
                    />
                    <button
                      type="submit"
                      disabled={busy || !bdayDay || !bdayMonth}
                      className="h-10 w-full rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] text-xs font-extrabold text-[var(--accent)] disabled:opacity-50"
                    >
                      Save My Birthday
                    </button>
                  </form>
                )}

                <Link
                  href={`/t/${encodeURIComponent(tableCode)}`}
                  className="flex min-h-12 w-full items-center justify-center rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-extrabold"
                >
                  Order Something Else
                </Link>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Fun Waiting Lounge while order is Queued or In Process */}
          {(order.status === "QUEUED" || order.status === "IN_PROCESS") && (
            <WaitingLounge tableCode={order.table?.code ?? tableCode} />
          )}

          {/* Payment Verification Status Pill + Customer Download Bill */}
          {order.status !== "AWAITING_PAYMENT" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs">
                <span className="inline-flex items-center gap-2 font-semibold text-[var(--text-muted)]">
                  <ShieldCheck
                    className={`h-4 w-4 ${
                      order.paymentStatus === "PAID"
                        ? "text-[var(--status-ok)]"
                        : "text-[var(--status-warn)]"
                    }`}
                  />
                  {order.paymentStatus === "PAID"
                    ? "Payment Confirmed"
                    : order.paymentStatus === "CASH_PENDING"
                    ? "Pay Cash at Counter"
                    : `Verifying UPI${order.utrRef ? ` (#${order.utrRef})` : ""}`}
                </span>
                <span className="font-mono font-extrabold tabular-nums">
                  {formatMoney(order.total, currency, locale)}
                </span>
              </div>

              <Link
                href={`/t/${encodeURIComponent(tableCode)}/order/${order.id}/bill`}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-extrabold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
              >
                <Download className="h-4 w-4 text-[var(--accent)]" />
                Download Bill / Tax Invoice (PDF)
              </Link>
            </div>
          )}

          {/* Order Items Summary */}
          <div className="rounded-2xl card-surface p-4 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Order Summary ({order.items.length} {order.items.length === 1 ? "item" : "items"})
            </p>
            <ul className="space-y-1.5">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between text-xs">
                  <span>
                    <strong className="font-mono text-[var(--accent)]">{item.quantity}×</strong>{" "}
                    {item.name}
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatMoney(item.lineTotal, currency, locale)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="border-t border-dashed border-[var(--border-subtle)] pt-2 space-y-1 text-xs">
              <div className="flex justify-between text-[var(--text-muted)]">
                <span>Subtotal</span>
                <span className="font-mono">{formatMoney(order.subtotal, currency, locale)}</span>
              </div>
              {order.discountAmt > 0 && (
                <div className="flex justify-between text-[var(--status-ok)] font-semibold">
                  <span>Discount</span>
                  <span className="font-mono">-{formatMoney(order.discountAmt, currency, locale)}</span>
                </div>
              )}
              {restaurant.gstEnabled && (
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>GST ({restaurant.gstPercent}%)</span>
                  <span className="font-mono">{formatMoney(order.taxAmt, currency, locale)}</span>
                </div>
              )}
              <div className="flex justify-between font-extrabold text-sm pt-1">
                <span>Total</span>
                <span className="font-mono text-[var(--accent)]">{formatMoney(order.total, currency, locale)}</span>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Floating Call Waiter Dock */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-4 py-3">
        <div className="mx-auto flex max-w-md items-center gap-2.5">
          <button
            type="button"
            onClick={() => setWaiterOpen(true)}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-extrabold"
          >
            <BellRing className="h-4 w-4 text-[var(--status-urgent)]" />
            Call Waiter
          </button>
          <Link
            href={`/t/${encodeURIComponent(tableCode)}`}
            className="flex min-h-12 flex-1 items-center justify-center rounded-2xl text-xs font-extrabold text-white"
            style={{ background: "var(--accent)" }}
          >
            View Menu
          </Link>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-[var(--text-primary)] px-4 py-2 text-xs font-bold text-[var(--bg-surface)] shadow-xl whitespace-nowrap">
          {toast}
        </div>
      )}

      <DrawerSheet
        open={waiterOpen}
        onOpenChange={(v) => {
          setWaiterOpen(v);
          if (!v && !waiterNoticeSeen) {
            setWaiterNoticeSeen(true);
            try {
              localStorage.setItem("ros-waiter-notice-seen", "1");
            } catch {}
          }
        }}
        side="bottom"
        title="Call Waiter"
        description={`Tap what you need at ${order.table?.code ?? tableCode}`}
      >
        <div className="space-y-3 pb-2">
          <div
            className={`rounded-2xl border px-3.5 py-2.5 text-xs font-semibold ${
              !waiterNoticeSeen
                ? "border-[var(--status-warn)]/50 bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
            }`}
          >
            <strong>Please note:</strong> The waiter should be called when needed only.
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { reason: "WATER" as const, label: "Water Refill", icon: <Droplets className="h-5 w-5" /> },
              { reason: "BILL" as const, label: "Bill Please", icon: <Receipt className="h-5 w-5" /> },
              { reason: "CUTLERY" as const, label: "Cutlery / Napkins", icon: <Utensils className="h-5 w-5" /> },
              { reason: "HELP" as const, label: "Need Help", icon: <HelpCircle className="h-5 w-5" /> },
            ].map((btn) => (
              <button
                key={btn.reason}
                type="button"
                disabled={busy}
                onClick={() => void sendWaiterCall(btn.reason)}
                className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-extrabold transition hover:border-[var(--accent)]"
              >
                <span className="text-[var(--accent)]">{btn.icon}</span>
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      </DrawerSheet>
      {/* Delightful Celebration Animations */}
      <ConfettiBurst
        show={showOrderBurst}
        tone="accent"
        title="Order Received!"
        subtitle="Complete payment below to receive your live queue token."
        onDone={() => setShowOrderBurst(false)}
      />
      <ConfettiBurst
        show={showPaymentBurst}
        tone="ok"
        title="Payment Confirmed!"
        subtitle="You're in the live queue — watch your token advance."
        onDone={() => setShowPaymentBurst(false)}
      />
      <ReviewThankYouBurst
        show={showReviewBurst}
        stars={stars}
        googleReviewUrl={
          restaurant.googleReviewEnabled &&
          restaurant.googleReviewUrl &&
          stars >= (restaurant.googleReviewMinStars ?? 4)
            ? restaurant.googleReviewUrl
            : null
        }
        onDone={() => setShowReviewBurst(false)}
      />
    </div>
  );
}
