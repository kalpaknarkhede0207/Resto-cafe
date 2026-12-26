"use client";

import React, { useState, useRef } from "react";
import { Minus, Plus, Search, ShoppingBag, X } from "lucide-react";
import type { FloorTableDTO, MenuCategoryDTO, SerializedSettings } from "@/lib/types";
import { DrawerSheet } from "@/components/ui/DrawerSheet";
import { formatMoney } from "@/lib/format";

interface QuickOrderDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: MenuCategoryDTO[];
  tables: FloorTableDTO[];
  settings: SerializedSettings;
  defaultTableId?: string | null;
  onCreated: () => void;
}

export function QuickOrderDrawer({
  open,
  onOpenChange,
  categories,
  tables,
  settings,
  defaultTableId,
  onCreated,
}: QuickOrderDrawerProps) {
  const [source, setSource] = useState<"WALK_IN" | "TAKEAWAY" | "ONLINE">("WALK_IN");
  const [tableId, setTableId] = useState<string>(defaultTableId ?? "");
  const [guestName, setGuestName] = useState("");
  const [notes, setNotes] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [activeCat, setActiveCat] = useState<string>(categories[0]?.id ?? "");
  const [searchQuery, setSearchQuery] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      setTableId(defaultTableId ?? "");
      setSearchQuery("");
      if (!activeCat && categories[0]) setActiveCat(categories[0].id);
      setTimeout(() => searchInputRef.current?.focus(), 180);
    }
  }, [open, defaultTableId, activeCat, categories]);

  const allItems = categories.flatMap((c) => c.items);
  const currentCat = categories.find((c) => c.id === activeCat) ?? categories[0];
  const trimmedSearch = searchQuery.trim().toLowerCase();
  const displayedItems = (
    trimmedSearch
      ? allItems.filter(
          (i) =>
            i.isAvailable &&
            (i.name.toLowerCase().includes(trimmedSearch) ||
              (i.description ?? "").toLowerCase().includes(trimmedSearch))
        )
      : (currentCat?.items ?? []).filter((i) => i.isAvailable)
  ).filter((i) => (!vegOnly ? true : i.isVeg));

  const adjust = (id: string, delta: number) => {
    setCart((prev) => {
      const next = (prev[id] ?? 0) + delta;
      const copy = { ...prev };
      if (next <= 0) delete copy[id];
      else copy[id] = next;
      return copy;
    });
  };

  const subtotal = Object.entries(cart).reduce((s, [id, qty]) => {
    const item = allItems.find((i) => i.id === id);
    return s + (item ? item.price * qty : 0);
  }, 0);

  const count = Object.values(cart).reduce((s, q) => s + q, 0);

  const submit = async () => {
    if (count === 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source,
          tableId: tableId || null,
          guestName: guestName || undefined,
          notes: notes || undefined,
          items: Object.entries(cart).map(([menuItemId, quantity]) => ({
            menuItemId,
            quantity,
          })),
        }),
      });
      if (res.ok) {
        setCart({});
        setGuestName("");
        setNotes("");
        onCreated();
        onOpenChange(false);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <DrawerSheet
      open={open}
      onOpenChange={onOpenChange}
      title="New Quick Order"
      description="Create a walk-in, takeaway, or table order straight into Kitchen KOT"
      widthClass="sm:max-w-[580px]"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {(["WALK_IN", "TAKEAWAY", "ONLINE"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSource(s)}
              className={`min-h-11 rounded-xl border-2 text-xs font-bold ${
                source === s
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
              }`}
            >
              {s.replace("_", " ")}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={tableId}
            onChange={(e) => setTableId(e.target.value)}
            className="h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold"
          >
            <option value="">No table (Counter / Takeaway)</option>
            {tables.map((t) => (
              <option key={t.id} value={t.id}>
                {t.code} — {t.label} ({t.status})
              </option>
            ))}
          </select>
          <input
            placeholder="Guest name (optional)"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            className="h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs"
          />
        </div>

        {/* Instant Cross-Category Menu Search */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search menu (coffee, paneer, pizza, fries...)"
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pl-9 pr-9 text-xs font-medium outline-none focus:border-[var(--accent)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setVegOnly((v) => !v)}
            className={`h-11 shrink-0 rounded-xl border px-3 text-xs font-bold transition ${
              vegOnly
                ? "border-green-600 bg-green-600 text-white"
                : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
            }`}
          >
            Veg
          </button>
        </div>

        {/* Category Pills (hidden while searching across all categories) */}
        {!trimmedSearch && (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveCat(c.id)}
                className={`shrink-0 h-9 rounded-full px-3.5 text-xs font-bold border transition ${
                  currentCat?.id === c.id
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}

        {/* Menu Items Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-0.5">
          {displayedItems.length === 0 ? (
            <p className="col-span-full rounded-2xl border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--text-muted)]">
              No dishes match &ldquo;{searchQuery}&rdquo;
            </p>
          ) : (
            displayedItems.map((item) => {
              const qty = cart[item.id] ?? 0;
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-2 rounded-2xl border p-3 ${
                    qty > 0
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]/35"
                      : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        loading="lazy"
                        className="h-11 w-11 shrink-0 rounded-xl object-cover border border-[var(--border-subtle)]"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2.5 w-2.5 rounded-sm border shrink-0 ${
                            item.isVeg ? "border-green-600 bg-green-600" : "border-red-600 bg-red-600"
                          }`}
                        />
                        <span className="text-xs font-bold truncate">{item.name}</span>
                      </div>
                      <p className="font-mono text-xs text-[var(--text-muted)] mt-0.5">
                        {formatMoney(item.price, settings.currencySymbol, settings.locale)}
                      </p>
                    </div>
                  </div>

                  {qty === 0 ? (
                    <button
                      type="button"
                      onClick={() => adjust(item.id, 1)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--accent)] font-bold"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  ) : (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => adjust(item.id, -1)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center font-mono text-xs font-extrabold">{qty}</span>
                      <button
                        type="button"
                        onClick={() => adjust(item.id, 1)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
                        style={{ background: "var(--accent)" }}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <input
          placeholder="Kitchen note (less spicy, no onion, etc.)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs"
        />

        <button
          type="button"
          disabled={count === 0 || busy}
          onClick={submit}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold text-white disabled:opacity-50"
          style={{ background: "var(--accent)" }}
        >
          <ShoppingBag className="h-5 w-5" />
          {busy
            ? "Sending to Kitchen..."
            : `Fire KOT • ${count} ${count === 1 ? "item" : "items"} • ${formatMoney(subtotal, settings.currencySymbol, settings.locale)}`}
        </button>
      </div>
    </DrawerSheet>
  );
}
