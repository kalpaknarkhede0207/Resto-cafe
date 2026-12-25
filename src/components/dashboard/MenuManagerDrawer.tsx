"use client";

import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { MenuCategoryDTO, MenuItemDTO, SerializedSettings } from "@/lib/types";
import { DrawerSheet } from "@/components/ui/DrawerSheet";
import { Switch } from "@/components/ui/Switch";
import { formatMoney } from "@/lib/format";

interface MenuManagerDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: MenuCategoryDTO[];
  settings: SerializedSettings;
  onRefresh: () => void;
}

export function MenuManagerDrawer({
  open,
  onOpenChange,
  categories,
  settings,
  onRefresh,
}: MenuManagerDrawerProps) {
  const [catName, setCatName] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [desc, setDesc] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [isVeg, setIsVeg] = useState(true);

  React.useEffect(() => {
    if (!categoryId && categories[0]) setCategoryId(categories[0].id);
  }, [categories, categoryId]);

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    await fetch("/api/menu/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: catName.trim() }),
    });
    setCatName("");
    onRefresh();
  };

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !price || !categoryId) return;
    await fetch("/api/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId,
        name: name.trim(),
        description: desc.trim() || undefined,
        price: Number(price),
        isVeg,
      }),
    });
    setName("");
    setPrice("");
    setDesc("");
    onRefresh();
  };

  const toggleItem = async (item: MenuItemDTO, next: boolean) => {
    await fetch(`/api/menu/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: next }),
    });
    onRefresh();
  };

  const deleteItem = async (id: string) => {
    await fetch(`/api/menu/${id}`, { method: "DELETE" });
    onRefresh();
  };

  return (
    <DrawerSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Menu Manager"
      description="Add dishes, toggle availability live on Table QR menus"
      widthClass="sm:max-w-[600px]"
    >
      <div className="space-y-4">
        <form onSubmit={addCategory} className="flex gap-2">
          <input
            placeholder="New category name (e.g. Smoothies)"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            className="h-10 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs"
          />
          <button
            type="submit"
            className="inline-flex h-10 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-bold"
          >
            <Plus className="h-3.5 w-3.5" />
            Category
          </button>
        </form>

        <form onSubmit={addItem} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 space-y-2.5">
          <p className="text-xs font-extrabold">Add Menu Item</p>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input
              required
              type="number"
              min={0}
              placeholder={`Price (${settings.currencySymbol})`}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-xs font-bold"
            />
          </div>
          <input
            required
            placeholder="Dish name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
          />
          <input
            placeholder="Short description (optional)"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
          />
          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={isVeg}
                onChange={(e) => setIsVeg(e.target.checked)}
                className="h-4 w-4 accent-green-600"
              />
              Vegetarian dish
            </label>
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1 rounded-xl px-4 text-xs font-bold text-white"
              style={{ background: "var(--accent)" }}
            >
              <Plus className="h-4 w-4" />
              Add Dish
            </button>
          </div>
        </form>

        {/* Categories & items */}
        <div className="space-y-4">
          {categories.map((cat) => (
            <div key={cat.id}>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                {cat.name} ({cat.items.length})
              </h3>
              <div className="space-y-1.5">
                {cat.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2.5 w-2.5 rounded-sm shrink-0 ${
                            item.isVeg ? "bg-green-600" : "bg-red-600"
                          }`}
                        />
                        <span className="text-xs font-bold truncate">{item.name}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        {formatMoney(item.price, settings.currencySymbol, settings.locale)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Switch
                        checked={item.isAvailable}
                        onCheckedChange={(v) => void toggleItem(item, v)}
                        label={`Toggle ${item.name} availability`}
                      />
                      <button
                        type="button"
                        onClick={() => void deleteItem(item.id)}
                        className="p-1.5 text-[var(--text-muted)] hover:text-[var(--status-urgent)]"
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </DrawerSheet>
  );
}
