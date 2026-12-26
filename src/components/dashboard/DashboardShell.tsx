"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Flame,
  History,
  LayoutGrid,
  LogOut,
  Moon,
  Plus,
  QrCode,
  Radio,
  Settings,
  Sparkles,
  Star,
  Sun,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from "lucide-react";
import type {
  CustomerDTO,
  DashboardSnapshot,
  FloorTableDTO,
  OfferConfigDTO,
  OrderDTO,
  SerializedSettings,
} from "@/lib/types";
import { formatMoney } from "@/lib/format";
import { formatQueueToken, normalizeOrderStatus } from "@/lib/queue";
import { useTheme } from "@/components/ThemeProvider";
import { CallWaiterRail } from "./CallWaiterRail";
import { LiveOrdersKotBoard } from "./LiveOrdersKotBoard";
import { TablesBillingTab } from "./TablesBillingTab";
import { OrderHistoryTab } from "./OrderHistoryTab";
import { UdhaarBirthdaysWidget } from "./UdhaarBirthdaysWidget";
import { OfferControlWidget } from "./OfferControlWidget";
import { RatingsAccountingWidget } from "./RatingsAccountingWidget";
import { BillingDrawer } from "./BillingDrawer";
import { CustomerLedgerDrawer } from "./CustomerLedgerDrawer";
import { OfferDrawer } from "./OfferDrawer";
import { AccountingDrawer } from "./AccountingDrawer";
import { QuickOrderDrawer } from "./QuickOrderDrawer";
import { MenuManagerDrawer } from "./MenuManagerDrawer";
import { QrCardsDrawer } from "./QrCardsDrawer";
import { SettingsDrawer } from "./SettingsDrawer";
import { StaffManagerDrawer } from "./StaffManagerDrawer";
import { ThermalPrintSheet } from "./ThermalPrintSheet";
import { OutletSwitcher } from "./OutletSwitcher";

type TabId = "queue" | "tables" | "history" | "customers" | "reports";

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // ignore autoplay restriction
  }
}

export function DashboardShell({ initialSnapshot }: { initialSnapshot: DashboardSnapshot }) {
  const router = useRouter();
  const { theme, toggleTheme, setAccent } = useTheme();
  const [data, setData] = useState<DashboardSnapshot>(initialSnapshot);
  const [activeTab, setActiveTab] = useState<TabId>("queue");
  const [connected, setConnected] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const soundRef = useRef(true);
  const [tick, setTick] = useState(0);

  // Drawers & Modals
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [billOrder, setBillOrder] = useState<OrderDTO | null>(null);
  const [verifyModalOrder, setVerifyModalOrder] = useState<OrderDTO | null>(null);
  const [billOpen, setBillOpen] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [ledgerCustomerId, setLedgerCustomerId] = useState<string | null>(null);
  const [offerOpen, setOfferOpen] = useState(false);
  const [accountingOpen, setAccountingOpen] = useState(false);
  const [quickOrderOpen, setQuickOrderOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [staffOpen, setStaffOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [printState, setPrintState] = useState<{ order: OrderDTO | null; mode: "KOT" | "RECEIPT" }>({
    order: null,
    mode: "KOT",
  });
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    setAccent(initialSnapshot.settings.accentPreset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSnapshot.settings.accentPreset]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3200);
  }, []);

  const refreshDashboard = useCallback(async () => {
    const res = await fetch("/api/dashboard", { cache: "no-store" });
    if (res.status === 401) {
      router.replace("/login");
      return;
    }
    if (res.ok) {
      const snap = (await res.json()) as DashboardSnapshot;
      setData(snap);
      setAccent(snap.settings.accentPreset);
    }
  }, [router, setAccent]);

  // Live timer tick every 15s for urgency timers
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 15000);
    return () => clearInterval(id);
  }, []);

  // SSE Live Event Stream
  useEffect(() => {
    const es = new EventSource("/api/events");
    es.addEventListener("connected", () => setConnected(true));
    es.onmessage = (ev) => {
      try {
        const payload = JSON.parse(ev.data) as { type: string; data?: Record<string, unknown> };
        if (payload.type === "order:created") {
          if (soundRef.current) playChime();
          showToast(
            `New order ${payload.data?.tokenLabel ?? ""} ${payload.data?.tableCode ? `from ${payload.data.tableCode}` : ""}`
          );
        } else if (payload.type === "waiter:created") {
          if (soundRef.current) playChime();
          showToast(`Call Waiter alert — ${payload.data?.tableCode ?? "Table"}`);
        } else if (payload.type === "rating:created") {
          showToast(`New ${payload.data?.stars ?? ""}-star rating received!`);
        }
        void refreshDashboard();
      } catch {
        // ignore heartbeat
      }
    };
    es.onerror = () => setConnected(false);
    return () => es.close();
  }, [refreshDashboard, showToast]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === "n") setQuickOrderOpen(true);
      if (e.key.toLowerCase() === "t") toggleTheme();
      if (e.key.toLowerCase() === "s") setSettingsOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleTheme]);

  // Actions
  const executeDeliver = async (order: OrderDTO) => {
    const res = await fetch(`/api/orders/${order.id}/deliver`, { method: "POST" });
    if (res.ok) {
      const json = await res.json();
      const deliveredLabel = formatQueueToken(json.delivered?.queueToken);
      const nextLabel = json.promoted ? formatQueueToken(json.promoted.queueToken) : null;
      showToast(
        nextLabel
          ? `${deliveredLabel} delivered! ${nextLabel} is now Processing.`
          : `${deliveredLabel} delivered to table!`
      );
      void refreshDashboard();
    }
  };

  const handleDeliverOrder = (order: OrderDTO) => {
    // Payment verification guardrail — warn if owner forgot to verify UPI / Cash first!
    if (order.paymentStatus !== "PAID" && order.paymentStatus !== "UDHAAR") {
      setVerifyModalOrder(order);
      return;
    }
    void executeDeliver(order);
  };

  const handleVerifyAndDeliver = async (order: OrderDTO, paymentMode: "UPI" | "CASH") => {
    await fetch(`/api/orders/${order.id}/verify-payment`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentMode }),
    });
    setVerifyModalOrder(null);
    await executeDeliver(order);
  };

  const handleStartNow = async (orderId: string) => {
    await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "IN_PROCESS" }),
    });
    showToast("Order moved to Now Processing!");
    void refreshDashboard();
  };

  const handleVerifyPayment = async (orderId: string, paymentMode?: "UPI" | "CASH") => {
    const res = await fetch(`/api/orders/${orderId}/verify-payment`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(paymentMode ? { paymentMode } : {}),
    });
    if (res.ok) {
      showToast("Payment verified & added to Poora Hisaab!");
      void refreshDashboard();
    }
  };

  const handleWaiterUpdate = async (id: string, status: "ACKNOWLEDGED" | "RESOLVED") => {
    await fetch(`/api/waiter-calls/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    void refreshDashboard();
  };

  const handleToggleOffer = async (isActive: boolean) => {
    setData((prev) => ({ ...prev, offer: { ...prev.offer, isActive } }));
    await fetch("/api/offers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
    showToast(isActive ? "Offer turned ON — live on QR menus!" : "Offer paused");
  };

  const handleAddTable = async () => {
    const nextNum = data.tables.length + 1;
    const code = `T-${String(nextNum).padStart(2, "0")}`;
    await fetch("/api/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        label: `Table ${nextNum}`,
        zone: "Main Hall",
        seats: 4,
        shape: "rounded",
        posX: 16 + ((nextNum * 40) % 380),
        posY: 42 + ((nextNum * 35) % 160),
      }),
    });
    showToast(`Added ${code}`);
    void refreshDashboard();
  };

  const handlePrint = (order: OrderDTO, mode: "KOT" | "RECEIPT") => {
    setPrintState({ order, mode });
    setTimeout(() => {
      window.print();
    }, 120);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  };

  const { settings, offer, accounting } = data;
  const unverifiedDelivered = data.orders.filter(
    (o) =>
      normalizeOrderStatus(o.status) === "DELIVERED" &&
      o.paymentStatus !== "PAID" &&
      o.paymentStatus !== "UDHAAR"
  );
  const activeQueueCount = data.orders.filter((o) => {
    const st = normalizeOrderStatus(o.status);
    return st === "IN_PROCESS" || st === "QUEUED";
  }).length;
  const pendingUdhaar = data.customers.reduce((s, c) => s + c.udhaarDue, 0);
  const openBillsCount = data.orders.filter(
    (o) =>
      o.paymentStatus !== "PAID" &&
      o.paymentStatus !== "UDHAAR" &&
      o.status !== "CANCELLED"
  ).length;

  const navItems: { id: TabId; label: string; short: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: "queue",
      label: "Live Queue",
      short: "Queue",
      icon: <Flame className="h-4 w-4" />,
      badge: activeQueueCount,
    },
    {
      id: "tables",
      label: "Tables & Billing",
      short: "Tables",
      icon: <LayoutGrid className="h-4 w-4" />,
      badge: openBillsCount,
    },
    {
      id: "history",
      label: "Order History",
      short: "History",
      icon: <History className="h-4 w-4" />,
    },
    {
      id: "customers",
      label: "Customers & Offers",
      short: "Guests",
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: "reports",
      label: "Reports & Setup",
      short: "Reports",
      icon: <BarChart3 className="h-4 w-4" />,
    },
  ];

  return (
    <>
      <div className="no-print min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex">
        {/* Desktop Persistent Left Sidebar */}
        <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] sticky top-0 h-screen">
          {/* Brand */}
          <div className="flex items-center gap-3 px-4 py-4 border-b border-[var(--border-subtle)]">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-xs font-extrabold text-white shadow-sm"
              style={{ background: "var(--accent)" }}
            >
              {settings.monogram}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold tracking-tight truncate">{settings.name}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-bold ${
                    connected ? "text-[var(--status-ok)]" : "text-[var(--status-warn)]"
                  }`}
                >
                  <Radio className="h-2.5 w-2.5" />
                  {connected ? "Live Sync" : "Syncing"}
                </span>
                <OutletSwitcher currentName={settings.name} />
              </div>
            </div>
          </div>

          {/* 5 Calm Navigation Tabs */}
          <nav className="flex-1 p-3 space-y-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl px-3.5 text-sm font-bold transition ${
                    isActive
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold tabular-nums ${
                        isActive
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Quick Utility Footer */}
          <div className="p-3 border-t border-[var(--border-subtle)] space-y-1">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <Utensils className="h-4 w-4" />
              Edit Menu
            </button>
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <QrCode className="h-4 w-4" />
              Table QR Cards
            </button>
            <button
              type="button"
              onClick={() => setStaffOpen(true)}
              className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <Users className="h-4 w-4" />
              Staff &amp; Waiter App
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <Settings className="h-4 w-4" />
              Settings
            </button>
          </div>
        </aside>

        {/* Right Main Column */}
        <div className="flex-1 min-w-0 flex flex-col pb-24 lg:pb-8">
          {/* Clean, Minimal Top Header */}
          <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
            <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-2 px-4 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="lg:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold text-white"
                  style={{ background: "var(--accent)" }}
                >
                  {settings.monogram}
                </div>
                <div className="min-w-0">
                  <h1 className="text-base font-extrabold tracking-tight truncate">
                    {navItems.find((n) => n.id === activeTab)?.label}
                  </h1>
                  <p className="hidden sm:block text-[11px] text-[var(--text-muted)] truncate">
                    {settings.name} • {settings.tagline}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTableId(null);
                    setQuickOrderOpen(true);
                  }}
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold text-white shadow-sm transition active:scale-95"
                  style={{ background: "var(--accent)" }}
                >
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">New Order</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSoundOn((s) => !s)}
                  aria-label="Toggle sound alerts"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Toggle theme"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                >
                  {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Lock dashboard"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--status-urgent)]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </header>

          {/* Calm Main Content */}
          <main className="mx-auto w-full max-w-[1400px] px-4 pt-4 space-y-4">
            {/* Call Waiter alerts stay visible globally on every tab */}
            <CallWaiterRail
              calls={data.waiterCalls}
              tick={tick}
              onUpdate={handleWaiterUpdate}
            />

            {/* TAB 1: LIVE QUEUE (Home — calm & distraction-free!) */}
            {activeTab === "queue" && (
              <div className="space-y-4">
                {/* Reminder if any already-delivered orders still need payment verification */}
                {unverifiedDelivered.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--status-warn)]/50 bg-[var(--status-warn-bg)] px-4 py-2.5 text-xs text-[var(--status-warn)]">
                    <span className="inline-flex items-center gap-2 font-extrabold">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      {unverifiedDelivered.length} delivered{" "}
                      {unverifiedDelivered.length === 1 ? "order needs" : "orders need"} payment verification!
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {unverifiedDelivered.slice(0, 2).map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => void handleVerifyPayment(o.id)}
                          className="h-8 rounded-lg bg-[var(--bg-surface)] px-2.5 font-mono text-[11px] font-extrabold text-[var(--text-primary)] shadow-sm"
                        >
                          Verify {formatQueueToken(o.queueToken)} •{" "}
                          {formatMoney(o.total, settings.currencySymbol, settings.locale)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quiet Single-Row KPI Strip */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
                  <div className="rounded-2xl card-surface px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Sales Today
                    </p>
                    <p className="mt-0.5 font-mono text-lg font-extrabold tabular-nums">
                      {formatMoney(accounting.totalRevenue, settings.currencySymbol, settings.locale)}
                    </p>
                  </div>
                  <div className="rounded-2xl card-surface px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Active Queue
                    </p>
                    <p className="mt-0.5 font-mono text-lg font-extrabold tabular-nums text-[var(--accent)]">
                      {activeQueueCount}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("customers")}
                    className="rounded-2xl card-surface px-4 py-3 text-left transition hover:border-[var(--accent)]"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Pending Udhaar
                    </p>
                    <p className="mt-0.5 font-mono text-lg font-extrabold tabular-nums text-[var(--status-warn)]">
                      {formatMoney(pendingUdhaar, settings.currencySymbol, settings.locale)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("reports")}
                    className="rounded-2xl card-surface px-4 py-3 text-left transition hover:border-[var(--accent)]"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Guest Rating
                    </p>
                    <p className="mt-0.5 font-mono text-lg font-extrabold tabular-nums inline-flex items-center gap-1">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      {accounting.avgRating > 0 ? accounting.avgRating.toFixed(1) : "—"}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleOffer(!offer.isActive)}
                    className={`col-span-2 md:col-span-1 rounded-2xl border px-4 py-3 text-left transition ${
                      offer.isActive
                        ? "border-[var(--status-ok)]/40 bg-[var(--status-ok-bg)] text-[var(--status-ok)]"
                        : "card-surface text-[var(--text-muted)]"
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                      <Sparkles className="h-3 w-3" />
                      Offer Switch
                    </p>
                    <p className="mt-0.5 text-sm font-extrabold">
                      {offer.isActive ? "LIVE (Tap off)" : "PAUSED (Tap on)"}
                    </p>
                  </button>
                </div>

                {/* Spacious Hero Live Queue Console */}
                <LiveOrdersKotBoard
                  orders={data.orders}
                  currency={settings.currencySymbol}
                  locale={settings.locale}
                  warnMinutes={settings.prepWarnMinutes}
                  urgentMinutes={settings.prepUrgentMinutes}
                  autoPromoteQueue={settings.autoPromoteQueue}
                  tick={tick}
                  onDeliver={(order) => void handleDeliverOrder(order)}
                  onStartNow={(id) => void handleStartNow(id)}
                  onVerifyPayment={(id) => void handleVerifyPayment(id)}
                  onPrintKot={(order) => handlePrint(order, "KOT")}
                  onOpenBill={(order) => {
                    setBillOrder(order);
                    setBillOpen(true);
                  }}
                />
              </div>
            )}

            {/* TAB 2: TABLES & BILLING (Clean Table Cards — no floor map) */}
            {activeTab === "tables" && (
              <TablesBillingTab
                tables={data.tables}
                orders={data.orders}
                settings={settings}
                onSelectTableForOrder={(table: FloorTableDTO) => {
                  setSelectedTableId(table.id);
                  setQuickOrderOpen(true);
                }}
                onOpenBill={(order) => {
                  setBillOrder(order);
                  setBillOpen(true);
                }}
                onOpenQr={() => setQrOpen(true)}
                onAddTable={handleAddTable}
                onNewOrder={() => {
                  setSelectedTableId(null);
                  setQuickOrderOpen(true);
                }}
              />
            )}

            {/* TAB 3: ORDER HISTORY (Print Bill & WhatsApp Bill!) */}
            {activeTab === "history" && (
              <OrderHistoryTab
                settings={settings}
                onPrintReceipt={(order) => handlePrint(order, "RECEIPT")}
              />
            )}

            {/* TAB 4: CUSTOMERS & OFFERS */}
            {activeTab === "customers" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <UdhaarBirthdaysWidget
                  customers={data.customers}
                  settings={settings}
                  onOpenLedger={(customer?: CustomerDTO) => {
                    setLedgerCustomerId(customer?.id ?? null);
                    setLedgerOpen(true);
                  }}
                />
                <OfferControlWidget
                  offer={offer}
                  promoOffers={data.promoOffers}
                  currency={settings.currencySymbol}
                  locale={settings.locale}
                  onToggleOffer={handleToggleOffer}
                  onOpenOffers={() => setOfferOpen(true)}
                  onRefresh={() => void refreshDashboard()}
                />
              </div>
            )}

            {/* TAB 5: REPORTS & SETUP */}
            {activeTab === "reports" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7">
                  <RatingsAccountingWidget
                    accounting={accounting}
                    ratings={data.ratings}
                    currency={settings.currencySymbol}
                    locale={settings.locale}
                    onOpenAccounting={() => setAccountingOpen(true)}
                  />
                </div>
                <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 content-start">
                  {[
                    {
                      title: "Menu Manager",
                      desc: "Add dishes, change prices, mark items out of stock",
                      icon: <Utensils className="h-5 w-5 text-[var(--accent)]" />,
                      onClick: () => setMenuOpen(true),
                    },
                    {
                      title: "Table QR Cards",
                      desc: "View, share & print QR ordering cards for every table",
                      icon: <QrCode className="h-5 w-5 text-[var(--accent)]" />,
                      onClick: () => setQrOpen(true),
                    },
                    {
                      title: "Staff & Waiter App (/staff)",
                      desc: "Add waiters/staff with 4-digit PINs — live Waiter Calls without financial access",
                      icon: <Users className="h-5 w-5 text-[var(--accent)]" />,
                      onClick: () => setStaffOpen(true),
                    },
                    {
                      title: "Brand, UPI & Warm Messages",
                      desc: "Restaurant name, theme colors, GST, UPI ID, queue messages & PIN",
                      icon: <Settings className="h-5 w-5 text-[var(--accent)]" />,
                      onClick: () => setSettingsOpen(true),
                    },
                  ].map((card) => (
                    <button
                      key={card.title}
                      type="button"
                      onClick={card.onClick}
                      className="flex items-start gap-3 rounded-3xl card-surface p-4 text-left transition hover:border-[var(--accent)]"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)]">
                        {card.icon}
                      </div>
                      <div>
                        <p className="text-sm font-extrabold">{card.title}</p>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">{card.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </main>
        </div>

        {/* Mobile Bottom Tab Navigation */}
        <nav className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
          <div className="grid grid-cols-5 px-1 py-1.5">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition ${
                    isActive ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
                  }`}
                >
                  {item.icon}
                  <span>{item.short}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute top-1 right-2.5 h-4 min-w-4 rounded-full bg-[var(--accent)] px-1 font-mono text-[9px] font-extrabold leading-4 text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Unverified Payment Verification Guardrail Modal */}
        {verifyModalOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-sm rounded-3xl card-surface p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--status-warn-bg)] text-[var(--status-warn)]">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold leading-tight">Verify Payment First?</h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatQueueToken(verifyModalOrder.queueToken)} •{" "}
                      {verifyModalOrder.table?.code ?? verifyModalOrder.source} •{" "}
                      <strong className="font-mono">
                        {formatMoney(verifyModalOrder.total, settings.currencySymbol, settings.locale)}
                      </strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setVerifyModalOrder(null)}
                  aria-label="Close"
                  className="text-[var(--text-muted)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                Status:{" "}
                <strong className="text-[var(--status-warn)]">
                  {verifyModalOrder.paymentStatus === "PENDING_VERIFY"
                    ? `UPI Unverified${verifyModalOrder.utrRef ? ` (UTR #${verifyModalOrder.utrRef})` : ""}`
                    : verifyModalOrder.paymentStatus === "CASH_PENDING"
                    ? "Cash Pending at Counter"
                    : "Unpaid"}
                </strong>
                . Confirm how you received payment before delivering:
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => void handleVerifyAndDeliver(verifyModalOrder, "UPI")}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] text-xs font-extrabold text-white"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Verify UPI Paid &amp; Mark Delivered
                </button>
                <button
                  type="button"
                  onClick={() => void handleVerifyAndDeliver(verifyModalOrder, "CASH")}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#B45309] text-xs font-extrabold text-white"
                >
                  <Wallet className="h-4 w-4" />
                  Collect Cash &amp; Mark Delivered
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = verifyModalOrder;
                    setVerifyModalOrder(null);
                    void executeDeliver(target);
                  }}
                  className="flex min-h-10 w-full items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Deliver Now (Remind Me to Verify Later)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Subtle bottom toast */}
        {toast && (
          <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-[var(--text-primary)] px-4 py-2.5 text-xs font-bold text-[var(--bg-surface)] shadow-xl whitespace-nowrap">
            {toast}
          </div>
        )}

        {/* Drawers */}
        <BillingDrawer
          order={billOrder}
          open={billOpen}
          onOpenChange={setBillOpen}
          settings={settings}
          offer={offer}
          customers={data.customers}
          tables={data.tables}
          onRefresh={() => void refreshDashboard()}
          onSettled={(settled) => {
            showToast(`Bill #${settled.orderNumber} settled (${settled.paymentMode})`);
            void refreshDashboard();
          }}
          onPrintReceipt={(o) => handlePrint(o, "RECEIPT")}
        />

        <CustomerLedgerDrawer
          open={ledgerOpen}
          onOpenChange={setLedgerOpen}
          customers={data.customers}
          initialCustomerId={ledgerCustomerId}
          settings={settings}
          offer={offer}
          onRefresh={() => void refreshDashboard()}
        />

        <OfferDrawer
          open={offerOpen}
          onOpenChange={setOfferOpen}
          offer={offer}
          currency={settings.currencySymbol}
          onSaved={(updated: OfferConfigDTO) => {
            setData((prev) => ({ ...prev, offer: updated }));
            showToast("Offers updated & synced to QR menu");
          }}
        />

        <AccountingDrawer
          open={accountingOpen}
          onOpenChange={setAccountingOpen}
          initialAccounting={accounting}
          ratings={data.ratings}
          settings={settings}
          onRefresh={() => void refreshDashboard()}
        />

        <QuickOrderDrawer
          open={quickOrderOpen}
          onOpenChange={setQuickOrderOpen}
          categories={data.categories}
          tables={data.tables}
          settings={settings}
          defaultTableId={selectedTableId}
          onCreated={() => {
            showToast("Order fired to Live Queue!");
            void refreshDashboard();
          }}
        />

        <MenuManagerDrawer
          open={menuOpen}
          onOpenChange={setMenuOpen}
          categories={data.categories}
          settings={settings}
          onRefresh={() => void refreshDashboard()}
        />

        <QrCardsDrawer
          open={qrOpen}
          onOpenChange={setQrOpen}
          tables={data.tables}
          settings={settings}
        />

        <StaffManagerDrawer
          open={staffOpen}
          onOpenChange={setStaffOpen}
          staff={data.staff}
          onRefresh={() => void refreshDashboard()}
        />

        <SettingsDrawer
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          settings={settings}
          onSaved={(next: SerializedSettings) => {
            setData((prev) => ({ ...prev, settings: next }));
            showToast(`Settings saved for "${next.name}"`);
          }}
        />
      </div>

      {/* Thermal Print Template (only visible in @media print) */}
      <ThermalPrintSheet
        order={printState.order}
        mode={printState.mode}
        settings={settings}
      />
    </>
  );
}
