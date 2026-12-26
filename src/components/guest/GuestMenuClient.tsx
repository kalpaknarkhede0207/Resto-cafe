"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  BellRing,
  CheckCircle2,
  Clock,
  Droplets,
  HelpCircle,
  Info,
  Minus,
  Moon,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Sun,
  Utensils,
  X,
} from "lucide-react";
import type {
  MenuCategoryDTO,
  MenuItemDTO,
  ModifierOption,
  OfferConfigDTO,
} from "@/lib/types";
import { DrawerSheet } from "@/components/ui/DrawerSheet";
import { BirthdayPicker } from "@/components/ui/BirthdayPicker";
import { ReviewThankYouBurst, WelcomeSplash } from "./CelebrationMotion";
import { useTheme } from "@/components/ThemeProvider";
import { formatMoney, parseModifiers } from "@/lib/format";

interface GuestRestaurant {
  name: string;
  tagline: string;
  monogram: string;
  accentPreset: string;
  currencySymbol: string;
  locale: string;
  gstEnabled: boolean;
  gstPercent: number;
  googleReviewEnabled?: boolean;
  googleReviewUrl?: string | null;
  googleReviewMinStars?: number;
}

interface GuestOrderSummary {
  id: string;
  orderNumber: number;
  status: string;
  total: number;
  items: { id: string; name: string; quantity: number; lineTotal: number }[];
}

interface CartEntry {
  key: string;
  menuItem: MenuItemDTO;
  modifiers: ModifierOption[];
  quantity: number;
  unitPrice: number;
}

interface GuestMenuClientProps {
  tableCode: string;
}

export function GuestMenuClient({ tableCode }: GuestMenuClientProps) {
  const router = useRouter();
  const { theme, toggleTheme, setAccent } = useTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [restaurant, setRestaurant] = useState<GuestRestaurant | null>(null);
  const [tableLabel, setTableLabel] = useState("");
  const [offer, setOffer] = useState<OfferConfigDTO | null>(null);
  const [categories, setCategories] = useState<MenuCategoryDTO[]>([]);
  const [activeOrders, setActiveOrders] = useState<GuestOrderSummary[]>([]);

  const [vegOnly, setVegOnly] = useState(false);
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [modItem, setModItem] = useState<MenuItemDTO | null>(null);
  const [pickedMods, setPickedMods] = useState<Record<string, ModifierOption[]>>({});

  const [cartOpen, setCartOpen] = useState(false);
  const [waiterOpen, setWaiterOpen] = useState(false);
  const [waiterNoticeSeen, setWaiterNoticeSeen] = useState(false);
  const [loyaltyInfoOpen, setLoyaltyInfoOpen] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);

  const [guestName, setGuestName] = useState("");
  const [phone, setPhone] = useState("");
  const [bdayDay, setBdayDay] = useState("");
  const [bdayMonth, setBdayMonth] = useState("");
  const [notes, setNotes] = useState("");
  const [stampInfo, setStampInfo] = useState<{ name: string; stamps: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Rating & Celebration Motion state
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState("");
  const [showWelcome, setShowWelcome] = useState(false);
  const [showReviewBurst, setShowReviewBurst] = useState(false);
  const [redeemStamps, setRedeemStamps] = useState(false);

  // Remembered guest profile + waiter notice flag
  useEffect(() => {
    try {
      const saved = localStorage.getItem("ros-guest-profile");
      if (saved) {
        const parsed = JSON.parse(saved) as { phone?: string; name?: string };
        if (parsed.phone) setPhone(parsed.phone);
        if (parsed.name) setGuestName(parsed.name);
      }
      if (localStorage.getItem("ros-waiter-notice-seen")) {
        setWaiterNoticeSeen(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // FIX: Wait until menu has finished loading before showing & timing the Welcome Splash!
  useEffect(() => {
    if (loading || !restaurant) return;
    try {
      const key = `ros-welcomed-${tableCode.toUpperCase()}`;
      if (!sessionStorage.getItem(key)) {
        setShowWelcome(true);
        sessionStorage.setItem(key, "1");
      }
    } catch {
      setShowWelcome(true);
    }
  }, [loading, restaurant, tableCode]);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? null : p)), 3000);
  };

  const loadMenu = useCallback(async () => {
    try {
      const res = await fetch(`/api/public/table/${encodeURIComponent(tableCode)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setError(`Table "${tableCode}" not found.`);
        return;
      }
      const data = await res.json();
      setRestaurant(data.restaurant);
      setTableLabel(data.table.label);
      setOffer(data.offer);
      setCategories(data.categories);
      setActiveOrders(data.activeOrders ?? []);
      setAccent(data.restaurant.accentPreset);
    } catch {
      setError("Could not load menu.");
    } finally {
      setLoading(false);
    }
  }, [tableCode, setAccent]);

  useEffect(() => {
    void loadMenu();
  }, [loadMenu]);

  // Live SSE updates for active guest orders
  const trackedOrderId = activeOrders[0]?.id;
  useEffect(() => {
    if (!trackedOrderId) return;
    const es = new EventSource(`/api/public/orders/${trackedOrderId}/stream`);
    es.onmessage = () => {
      void loadMenu();
    };
    return () => es.close();
  }, [trackedOrderId, loadMenu]);

  // Stamp lookup when guest enters 10-digit phone
  useEffect(() => {
    const clean = phone.replace(/\D/g, "");
    if (clean.length < 10) {
      setStampInfo(null);
      return;
    }
    fetch(`/api/public/customer?phone=${clean}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.customer) setStampInfo({ name: d.customer.name, stamps: d.customer.stamps });
        else setStampInfo(null);
      })
      .catch(() => {});
  }, [phone]);

  const addItem = (item: MenuItemDTO, modifiers: ModifierOption[] = []) => {
    const modKey = modifiers.map((m) => m.label).sort().join("|");
    const key = `${item.id}::${modKey}`;
    const unitPrice = item.price + modifiers.reduce((s, m) => s + m.priceDelta, 0);
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [...prev, { key, menuItem: item, modifiers, quantity: 1, unitPrice }];
    });
    flash(`Added ${item.name}`);
  };

  const isGroupMultiSelect = (g: { name: string; multiSelect?: boolean }) =>
    Boolean(g.multiSelect) || /add[- ]?on|extra|topping/i.test(g.name);

  const openItem = (item: MenuItemDTO) => {
    const groups = parseModifiers(item.modifiersJson);
    if (groups.length === 0) {
      addItem(item, []);
      return;
    }
    const defaults: Record<string, ModifierOption[]> = {};
    groups.forEach((g) => {
      if (isGroupMultiSelect(g)) {
        defaults[g.name] = [];
      } else if (g.options[0]) {
        defaults[g.name] = [g.options[0]];
      }
    });
    setPickedMods(defaults);
    setModItem(item);
  };

  const toggleModOption = (
    group: { name: string; multiSelect?: boolean },
    opt: ModifierOption
  ) => {
    setPickedMods((prev) => {
      const current = prev[group.name] ?? [];
      if (isGroupMultiSelect(group)) {
        const exists = current.some((o) => o.label === opt.label);
        return {
          ...prev,
          [group.name]: exists
            ? current.filter((o) => o.label !== opt.label)
            : [...current, opt],
        };
      }
      return { ...prev, [group.name]: [opt] };
    });
  };

  const adjustCart = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const subtotal = cart.reduce((s, c) => s + c.unitPrice * c.quantity, 0);
  const count = cart.reduce((s, c) => s + c.quantity, 0);

  const stampTarget = offer?.stampTarget ?? 10;
  const stampPercent = offer?.stampRewardPercent ?? 50;
  const stampCap = offer?.stampMaxDiscount ?? 500;
  const canRedeemReward = Boolean(
    offer?.stampEnabled && stampInfo && stampInfo.stamps >= stampTarget
  );

  const rewardDiscountPreview =
    canRedeemReward && redeemStamps
      ? Math.min(subtotal, (subtotal * stampPercent) / 100, stampCap > 0 ? stampCap : subtotal)
      : 0;

  const discountPreview =
    rewardDiscountPreview > 0
      ? rewardDiscountPreview
      : offer && offer.isActive && subtotal >= offer.minOrderAmount
      ? offer.discountType === "PERCENT"
        ? (subtotal * offer.discountValue) / 100
        : Math.min(subtotal, offer.discountValue)
      : 0;

  const submitOrder = async () => {
    if (cart.length === 0) return;
    setBusy(true);
    try {
      const cleanPhone = phone.replace(/\D/g, "");
      if (cleanPhone.length >= 10) {
        try {
          localStorage.setItem(
            "ros-guest-profile",
            JSON.stringify({ phone: cleanPhone, name: guestName.trim() })
          );
        } catch {}
      }

      const res = await fetch("/api/public/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableCode,
          guestName: guestName.trim() || undefined,
          phone: phone.trim() || undefined,
          birthdayDay: bdayDay ? Number(bdayDay) : null,
          birthdayMonth: bdayMonth ? Number(bdayMonth) : null,
          redeemStamps: Boolean(canRedeemReward && redeemStamps),
          notes: notes.trim() || undefined,
          items: cart.map((c) => ({
            menuItemId: c.menuItem.id,
            quantity: c.quantity,
            modifiers: c.modifiers,
          })),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setCart([]);
        setNotes("");
        setRedeemStamps(false);
        setCartOpen(false);
        if (data.redirectUrl) {
          router.push(`${data.redirectUrl}?fresh=1`);
          return;
        }
        flash("Order created!");
        await loadMenu();
      } else {
        flash("Could not place order. Please try again.");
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
          orderId: activeOrders[0]?.id,
          stars,
          comment: comment.trim() || undefined,
        }),
      });
      if (res.ok) {
        setRatingOpen(false);
        setComment("");
        setShowReviewBurst(true);
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-muted)] text-sm font-semibold">
        Loading table menu...
      </div>
    );
  }

  if (error || !restaurant) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] p-6 text-center">
        <div className="rounded-3xl card-surface p-8 max-w-sm">
          <h1 className="text-lg font-extrabold">Menu Unavailable</h1>
          <p className="mt-2 text-xs text-[var(--text-muted)]">{error}</p>
        </div>
      </div>
    );
  }

  const sq = searchQuery.trim().toLowerCase();
  const visibleCategories = categories
    .filter((c) => sq || selectedCat === "all" || c.id === selectedCat)
    .map((c) => ({
      ...c,
      items: c.items.filter(
        (i) =>
          (!vegOnly || i.isVeg) &&
          (!sq ||
            i.name.toLowerCase().includes(sq) ||
            (i.description ?? "").toLowerCase().includes(sq))
      ),
    }))
    .filter((c) => c.items.length > 0);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-28">
      <div className="mx-auto max-w-xl">
        {/* Sticky Mobile Header */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-xs font-extrabold text-white"
                style={{ background: "var(--accent)" }}
              >
                {restaurant.monogram}
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-extrabold tracking-tight truncate">{restaurant.name}</h1>
                <p className="text-[11px] font-semibold text-[var(--accent)]">
                  {tableCode.toUpperCase()} • {tableLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRatingOpen(true)}
                aria-label="Rate us"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
              >
                <Star className="h-4 w-4 text-amber-500" />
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

        <div className="px-4 pt-3 space-y-3">
          {/* 10-Order Loyalty Stamp Card */}
          {offer?.stampEnabled && (
            <div
              className={`rounded-2xl border p-3.5 ${
                canRedeemReward
                  ? "border-[var(--status-ok)] bg-[var(--status-ok-bg)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
                    <Award className={`h-4 w-4 ${canRedeemReward ? "text-[var(--status-ok)]" : "text-[var(--accent)]"}`} />
                    {stampInfo
                      ? `${stampInfo.name}'s Loyalty Card`
                      : `${stampTarget}-Order Stamp Card`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLoyaltyInfoOpen(true)}
                    aria-label="How loyalty card works"
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--accent)]"
                  >
                    <Info className="h-3.5 w-3.5" />
                  </button>
                </div>
                <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[var(--accent)]">
                  {stampInfo ? `${stampInfo.stamps}/${stampTarget}` : `Up to ${stampPercent}% off`}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {Array.from({ length: Math.min(10, stampTarget) }).map((_, i) => {
                  const filled = stampInfo ? i < stampInfo.stamps : false;
                  return (
                    <div
                      key={i}
                      className={`flex h-7 items-center justify-center rounded-full border font-mono text-[10px] font-extrabold ${
                        filled
                          ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                          : "border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                      }`}
                    >
                      {i + 1}
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] font-semibold text-[var(--text-muted)]">
                {canRedeemReward
                  ? `Unlocked! Redeem in cart for up to ${stampPercent}% off this order.`
                  : stampInfo
                  ? `${Math.max(0, stampTarget - stampInfo.stamps)} more orders to unlock up to ${stampPercent}% off!`
                  : `Enter your mobile in Cart to collect stamps on every order — 10 orders = up to ${stampPercent}% off!`}
              </p>
            </div>
          )}

          {/* Active Offer Banner */}
          {offer && offer.isActive && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-3">
              <div>
                <p className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
                  <Sparkles className="h-3 w-3" />
                  Live Offer
                </p>
                <p className="text-sm font-extrabold">{offer.title}</p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Min order {formatMoney(offer.minOrderAmount, restaurant.currencySymbol, restaurant.locale)}
                </p>
              </div>
              <span
                className="rounded-xl px-2.5 py-1 font-mono text-xs font-extrabold text-white shrink-0"
                style={{ background: "var(--accent)" }}
              >
                {offer.discountType === "PERCENT"
                  ? `${offer.discountValue}% OFF`
                  : `${formatMoney(offer.discountValue, restaurant.currencySymbol)} OFF`}
              </span>
            </div>
          )}

          {/* Live Order Tracker Banner */}
          {activeOrders.length > 0 && (
            <Link
              href={`/t/${encodeURIComponent(tableCode)}/order/${activeOrders[0].id}`}
              className="block rounded-2xl border border-[var(--status-ok)]/35 bg-[var(--status-ok-bg)] px-4 py-3 transition hover:border-[var(--status-ok)]"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-extrabold text-[var(--status-ok)] flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  Order #{activeOrders[0].orderNumber} —{" "}
                  {activeOrders[0].status === "AWAITING_PAYMENT"
                    ? "Complete Payment"
                    : activeOrders[0].status === "IN_PROCESS" || activeOrders[0].status === "PREPARING"
                    ? "Processing Now"
                    : "Queued"}
                </p>
                <span className="text-[10px] font-extrabold text-[var(--status-ok)] underline">
                  Track Live →
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[10px] font-bold">
                {["QUEUED", "IN_PROCESS", "DELIVERED"].map((step, i) => {
                  const norm =
                    activeOrders[0].status === "AWAITING_PAYMENT"
                      ? -1
                      : activeOrders[0].status === "IN_PROCESS" || activeOrders[0].status === "PREPARING"
                      ? 1
                      : activeOrders[0].status === "DELIVERED"
                      ? 2
                      : 0;
                  const reached = i <= norm;
                  return (
                    <div
                      key={step}
                      className={`rounded-lg py-1 ${
                        reached
                          ? "bg-[var(--status-ok)] text-white"
                          : "bg-white/60 dark:bg-black/20 text-[var(--text-muted)]"
                      }`}
                    >
                      {step === "QUEUED" ? "Queued" : step === "IN_PROCESS" ? "Processing" : "Delivered"}
                    </div>
                  );
                })}
              </div>
            </Link>
          )}

          {/* Instant Menu Search Bar */}
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search coffee, paneer, pizza, desserts..."
              className="h-11 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-10 pr-10 text-xs font-medium shadow-sm outline-none focus:border-[var(--accent)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`shrink-0 h-9 rounded-full border px-3 text-xs font-bold transition ${
                vegOnly
                  ? "border-green-600 bg-green-600 text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              Veg Only
            </button>
            <button
              type="button"
              onClick={() => setSelectedCat("all")}
              className={`shrink-0 h-9 rounded-full border px-3.5 text-xs font-bold ${
                selectedCat === "all"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              }`}
            >
              All
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCat(c.id)}
                className={`shrink-0 h-9 rounded-full border px-3.5 text-xs font-bold ${
                  selectedCat === c.id
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {/* Menu Listing */}
          <div className="space-y-5 pt-1">
            {visibleCategories.map((cat) => (
              <section key={cat.id}>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  {cat.name}
                </h2>
                <div className="space-y-2.5">
                  {cat.items.map((item) => {
                    const qty = cart
                      .filter((c) => c.menuItem.id === item.id)
                      .reduce((s, c) => s + c.quantity, 0);
                    return (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 rounded-2xl card-surface p-3.5"
                      >
                        <div className="min-w-0 flex-1 pr-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border ${
                                item.isVeg ? "border-green-600" : "border-red-600"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  item.isVeg ? "bg-green-600" : "bg-red-600"
                                }`}
                              />
                            </span>
                            <h3 className="text-sm font-extrabold leading-snug">{item.name}</h3>
                          </div>
                          <div className="mt-1 flex items-center gap-2.5">
                            <span className="font-mono text-sm font-extrabold tabular-nums">
                              {formatMoney(item.price, restaurant.currencySymbol, restaurant.locale)}
                            </span>
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                              <Clock className="h-2.5 w-2.5" />
                              {item.prepMinutes}m
                            </span>
                            {item.trackInventory &&
                              typeof item.stockQty === "number" &&
                              item.stockQty > 0 &&
                              item.stockQty <= (item.lowStockThreshold ?? 5) && (
                                <span className="rounded-full bg-[var(--status-warn-bg)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--status-warn)]">
                                  Only {item.stockQty} left
                                </span>
                              )}
                          </div>
                          {item.description && (
                            <p className="mt-1.5 text-xs text-[var(--text-muted)] leading-snug line-clamp-2">
                              {item.description}
                            </p>
                          )}
                        </div>

                        {/* Swiggy / Zomato style photo + floating ADD button */}
                        <div className="relative shrink-0 w-[96px] sm:w-[108px] pb-3.5">
                          <button
                            type="button"
                            onClick={() => openItem(item)}
                            className="block h-[92px] sm:h-[98px] w-[96px] sm:w-[108px] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                          >
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                loading="lazy"
                                className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--accent-soft)] text-[var(--accent)]">
                                <Utensils className="h-6 w-6 opacity-70" />
                              </div>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => openItem(item)}
                            className={`absolute bottom-0 left-1/2 -translate-x-1/2 inline-flex h-9 min-w-[84px] items-center justify-center gap-1 rounded-xl border-2 px-3 text-xs font-extrabold shadow-md transition active:scale-95 ${
                              qty > 0
                                ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                                : "border-[var(--accent)]/60 bg-[var(--bg-surface)] text-[var(--accent)]"
                            }`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            {qty > 0 ? `${qty}` : "ADD"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>

      {/* Floating Bottom Action Dock (safe-area mobile polish) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-3 sm:px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-xl items-center gap-2.5">
          <button
            type="button"
            onClick={() => setWaiterOpen(true)}
            className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-xs font-extrabold"
          >
            <BellRing className="h-4 w-4 text-[var(--status-urgent)]" />
            Call Waiter
          </button>

          <button
            type="button"
            disabled={count === 0}
            onClick={() => setCartOpen(true)}
            className="flex min-h-12 flex-1 items-center justify-between rounded-2xl px-4 text-xs font-extrabold text-white shadow-md disabled:opacity-45"
            style={{ background: "var(--accent)" }}
          >
            <span className="inline-flex items-center gap-1.5">
              <ShoppingBag className="h-4 w-4" />
              {count === 0 ? "Cart Empty" : `${count} ${count === 1 ? "item" : "items"} • View Cart`}
            </span>
            {count > 0 && (
              <span className="font-mono tabular-nums">
                {formatMoney(subtotal - discountPreview, restaurant.currencySymbol, restaurant.locale)}
              </span>
            )}
          </button>
        </div>
      </div>

      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-[var(--text-primary)] px-4 py-2 text-xs font-bold text-[var(--bg-surface)] shadow-xl">
          {toast}
        </div>
      )}

      {/* Modifier Bottom Sheet (single-select radio & multi-select checkboxes!) */}
      <DrawerSheet
        open={Boolean(modItem)}
        onOpenChange={(v) => !v && setModItem(null)}
        side="bottom"
        title={modItem?.name ?? "Customize"}
        description={modItem?.description ?? undefined}
      >
        {modItem && (() => {
          const allSelected = Object.values(pickedMods).flat();
          const modTotal = modItem.price + allSelected.reduce((s, o) => s + o.priceDelta, 0);
          return (
            <div className="space-y-4">
              {parseModifiers(modItem.modifiersJson).map((group) => {
                const multi = isGroupMultiSelect(group);
                return (
                  <div key={group.name}>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                        {group.name}
                      </p>
                      <span className="text-[10px] font-bold text-[var(--accent)]">
                        {multi ? "Select multiple" : "Pick 1"}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {group.options.map((opt) => {
                        const selected = (pickedMods[group.name] ?? []).some((o) => o.label === opt.label);
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => toggleModOption(group, opt)}
                            className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border-2 px-3 text-xs font-bold transition ${
                              selected
                                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                            }`}
                          >
                            <span className="inline-flex items-center gap-2">
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center border-2 text-[10px] font-extrabold ${
                                  multi ? "rounded-md" : "rounded-full"
                                } ${
                                  selected
                                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                                    : "border-[var(--border-strong)]"
                                }`}
                              >
                                {selected ? "✓" : ""}
                              </span>
                              {opt.label}
                            </span>
                            {opt.priceDelta > 0 && (
                              <span className="font-mono">
                                +{formatMoney(opt.priceDelta, restaurant.currencySymbol)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  addItem(modItem, allSelected);
                  setModItem(null);
                }}
                className="flex min-h-12 w-full items-center justify-center rounded-2xl text-sm font-extrabold text-white"
                style={{ background: "var(--accent)" }}
              >
                Add to Cart • {formatMoney(modTotal, restaurant.currencySymbol, restaurant.locale)}
              </button>
            </div>
          );
        })()}
      </DrawerSheet>

      {/* Cart Drawer */}
      <DrawerSheet
        open={cartOpen}
        onOpenChange={setCartOpen}
        side="bottom"
        title="Your Order"
        description={`Table ${tableCode.toUpperCase()} • Direct to Kitchen KOT`}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            {cart.map((entry) => (
              <div
                key={entry.key}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold">{entry.menuItem.name}</p>
                  {entry.modifiers.length > 0 && (
                    <p className="text-[10px] text-[var(--text-muted)]">
                      {entry.modifiers.map((m) => m.label).join(", ")}
                    </p>
                  )}
                  <p className="font-mono text-xs text-[var(--accent)] font-bold">
                    {formatMoney(entry.unitPrice * entry.quantity, restaurant.currencySymbol, restaurant.locale)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustCart(entry.key, -1)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-6 text-center font-mono text-xs font-extrabold">
                    {entry.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustCart(entry.key, 1)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
                    style={{ background: "var(--accent)" }}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* 1-Tap Extras Upsell Strip inside Cart (Water Bottles, Ice Cream, Grab-and-Go) */}
          {(() => {
            const extrasItems = categories
              .filter((c) => /extra|water|ice cream|grab/i.test(c.name))
              .flatMap((c) => c.items)
              .slice(0, 8);
            if (extrasItems.length === 0) return null;
            return (
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  Add Extras? (Water, Ice Cream &amp; More)
                </p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {extrasItems.map((ex) => (
                    <div
                      key={ex.id}
                      className="flex w-32 shrink-0 flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 gap-1.5"
                    >
                      {ex.imageUrl && (
                        <img
                          src={ex.imageUrl}
                          alt={ex.name}
                          className="h-16 w-full rounded-xl object-cover"
                        />
                      )}
                      <p className="text-[10px] font-extrabold leading-tight line-clamp-2">
                        {ex.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => addItem(ex, [])}
                        className="inline-flex h-7 w-full items-center justify-center gap-1 rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] text-[10px] font-extrabold text-[var(--accent)]"
                      >
                        <Plus className="h-3 w-3" />
                        {formatMoney(ex.price, restaurant.currencySymbol, restaurant.locale)}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              placeholder="Your name (optional)"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              className="h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs"
            />
            <input
              type="tel"
              placeholder="Mobile (stamps & offers)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 font-mono text-xs"
            />
          </div>

          {phone.replace(/\D/g, "").length >= 10 && !stampInfo && (
            <div className="rounded-xl border border-dashed border-[var(--accent)]/40 bg-[var(--accent-soft)]/35 p-3">
              <BirthdayPicker
                day={bdayDay}
                month={bdayMonth}
                onChange={({ day, month }) => {
                  setBdayDay(day);
                  setBdayMonth(month);
                }}
                label="Optional: Share your Birthday for a free treat!"
              />
            </div>
          )}

          {stampInfo && offer?.stampEnabled && (
            <div className="rounded-xl bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-bold">
                  <Award className="h-4 w-4 text-[var(--accent)]" />
                  Welcome back, {stampInfo.name}!
                </span>
                <span className="font-mono font-extrabold text-[var(--accent)]">
                  {stampInfo.stamps}/{stampTarget} stamps
                </span>
              </div>
              {canRedeemReward && (
                <label className="flex items-center justify-between gap-2 rounded-lg bg-[var(--status-ok-bg)] px-2.5 py-2 font-extrabold text-[var(--status-ok)] cursor-pointer">
                  <span className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={redeemStamps}
                      onChange={(e) => setRedeemStamps(e.target.checked)}
                      className="h-4 w-4 accent-green-600"
                    />
                    Redeem {stampTarget} stamps (up to {stampPercent}% off!)
                  </span>
                </label>
              )}
            </div>
          )}

          <input
            placeholder="Cooking note (less spicy, allergy info...)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs"
          />

          <div className="rounded-xl bg-[var(--bg-elevated)] p-3 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Subtotal</span>
              <span className="font-mono">{formatMoney(subtotal, restaurant.currencySymbol, restaurant.locale)}</span>
            </div>
            {discountPreview > 0 && (
              <div className="flex justify-between text-[var(--status-ok)] font-bold">
                <span>Offer Discount</span>
                <span className="font-mono">-{formatMoney(discountPreview, restaurant.currencySymbol, restaurant.locale)}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={submitOrder}
            className="flex min-h-14 w-full items-center justify-center rounded-2xl text-sm font-extrabold text-white disabled:opacity-60"
            style={{ background: "var(--accent)" }}
          >
            {busy ? "Creating Order..." : "Place Order & Pay via UPI QR →"}
          </button>
        </div>
      </DrawerSheet>

      {/* Call Waiter Bottom Sheet (with polite 1st-time notice!) */}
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
        description={`Tap what you need at ${tableCode.toUpperCase()}`}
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
                onClick={() => sendWaiterCall(btn.reason)}
                className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-extrabold transition hover:border-[var(--accent)] active:scale-95"
              >
                <span className="text-[var(--accent)]">{btn.icon}</span>
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      </DrawerSheet>

      {/* Loyalty Card Info Sheet (i button) */}
      <DrawerSheet
        open={loyaltyInfoOpen}
        onOpenChange={setLoyaltyInfoOpen}
        side="bottom"
        title="How Loyalty Stamps Work"
        description={`Earn rewards automatically at ${restaurant.name}`}
      >
        <div className="space-y-3 pb-3 text-xs">
          <div className="rounded-2xl bg-[var(--accent-soft)] p-4 text-center">
            <p className="text-2xl font-extrabold text-[var(--accent)]">
              {stampTarget} Orders = Up to {stampPercent}% Off!
            </p>
            {stampCap > 0 && (
              <p className="mt-1 text-[11px] font-semibold text-[var(--text-muted)]">
                Maximum discount up to {formatMoney(stampCap, restaurant.currencySymbol, restaurant.locale)} on your reward order.
              </p>
            )}
          </div>
          <ul className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-[var(--text-muted)] leading-snug">
            <li>• Enter your <strong>10-digit mobile number</strong> in the cart when ordering.</li>
            <li>• You earn <strong>+1 stamp</strong> automatically for every completed order.</li>
            <li>• We remember your phone on this device so your progress appears right here next time!</li>
            <li>• Once you reach <strong>{stampTarget} stamps</strong>, tick <strong>Redeem Reward</strong> in your cart to enjoy your discount instantly.</li>
          </ul>
          <button
            type="button"
            onClick={() => setLoyaltyInfoOpen(false)}
            className="flex h-11 w-full items-center justify-center rounded-2xl text-xs font-extrabold text-white"
            style={{ background: "var(--accent)" }}
          >
            Got it!
          </button>
        </div>
      </DrawerSheet>

      {/* Rating Bottom Sheet */}
      <DrawerSheet
        open={ratingOpen}
        onOpenChange={setRatingOpen}
        side="bottom"
        title="Rate Your Experience"
        description="Your feedback goes straight to the owner"
      >
        <form onSubmit={submitRating} className="space-y-4 pb-4">
          <div className="flex justify-center gap-2 py-2">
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
            rows={3}
            placeholder="What did you love or what can we improve?"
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
            Submit Feedback
          </button>
        </form>
      </DrawerSheet>
      {/* Delightful Customer Motion Moments */}
      <WelcomeSplash
        show={showWelcome}
        name={restaurant.name}
        tagline={restaurant.tagline}
        monogram={restaurant.monogram}
        onDone={() => setShowWelcome(false)}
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
