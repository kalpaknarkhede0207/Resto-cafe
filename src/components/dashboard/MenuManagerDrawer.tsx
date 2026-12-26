"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Plus, Trash2, Utensils, X } from "lucide-react";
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

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const MAX = 480;
        const scale = Math.min(1, MAX / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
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
  const [imageUrl, setImageUrl] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [isVeg, setIsVeg] = useState(true);
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [editPhotoUrl, setEditPhotoUrl] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const editFileRef = useRef<HTMLInputElement>(null);

  const toggleInventory = async (item: MenuItemDTO, trackInventory: boolean) => {
    await fetch(`/api/menu/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trackInventory,
        stockQty: trackInventory ? (item.stockQty ?? 10) : null,
      }),
    });
    onRefresh();
  };

  const quickRestock = async (item: MenuItemDTO, delta: number) => {
    await fetch("/api/inventory/restock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ menuItemId: item.id, delta }),
    });
    onRefresh();
  };

  const updateThreshold = async (item: MenuItemDTO, lowStockThreshold: number) => {
    await fetch(`/api/menu/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lowStockThreshold: Math.max(0, lowStockThreshold) }),
    });
    onRefresh();
  };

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
        imageUrl: imageUrl.trim() || null,
      }),
    });
    setName("");
    setPrice("");
    setDesc("");
    setImageUrl("");
    onRefresh();
  };

  const uploadCompressedImage = async (dataUrl: string): Promise<string> => {
    try {
      const res = await fetch("/api/upload/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.url) return String(json.url);
      }
    } catch {
      // fall back to inline data URL
    }
    return dataUrl;
  };

  const handleUploadNew = async (file: File | undefined) => {
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file);
    const uploadedUrl = await uploadCompressedImage(dataUrl);
    setImageUrl(uploadedUrl);
  };

  const handleUploadEdit = async (itemId: string, file: File | undefined) => {
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file);
    const uploadedUrl = await uploadCompressedImage(dataUrl);
    await fetch(`/api/menu/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: uploadedUrl }),
    });
    setEditingPhotoId(null);
    onRefresh();
  };

  const saveEditPhotoUrl = async (itemId: string) => {
    await fetch(`/api/menu/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: editPhotoUrl.trim() || null }),
    });
    setEditingPhotoId(null);
    setEditPhotoUrl("");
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
      description="Add dishes, upload photos, and toggle availability live"
      widthClass="sm:max-w-[620px]"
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

          {/* Photo URL or Direct Phone/Camera Upload */}
          <div className="flex items-center gap-2">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center">
              {imageUrl ? (
                <img src={imageUrl} alt="Preview" className="h-full w-full object-cover" />
              ) : (
                <Utensils className="h-4 w-4 text-[var(--text-muted)]" />
              )}
            </div>
            <input
              placeholder="Paste image URL or upload photo →"
              value={imageUrl.startsWith("data:") ? "Uploaded photo ready" : imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="h-10 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleUploadNew(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-bold hover:border-[var(--accent)]"
            >
              <ImagePlus className="h-4 w-4 text-[var(--accent)]" />
              Photo
            </button>
            {imageUrl && (
              <button
                type="button"
                onClick={() => setImageUrl("")}
                aria-label="Clear photo"
                className="text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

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

        {/* Low Stock Filter */}
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-[var(--text-muted)]">
            Enable <strong>Track Stock</strong> on items like water bottles or ice cream to auto-hide when sold out.
          </p>
          <button
            type="button"
            onClick={() => setLowStockOnly((v) => !v)}
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold border transition ${
              lowStockOnly
                ? "border-[var(--status-warn)] bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
            }`}
          >
            {lowStockOnly ? "Showing Low Stock" : "Low Stock Only"}
          </button>
        </div>

        {/* Categories & items */}
        <div className="space-y-4">
          {categories.map((cat) => {
            const items = lowStockOnly
              ? cat.items.filter(
                  (i) =>
                    i.trackInventory &&
                    (i.stockQty ?? 0) <= (i.lowStockThreshold ?? 5)
                )
              : cat.items;
            if (lowStockOnly && items.length === 0) return null;
            return (
            <div key={cat.id}>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                {cat.name} ({items.length})
              </h3>
              <div className="space-y-2">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPhotoId(editingPhotoId === item.id ? null : item.id);
                            setEditPhotoUrl(item.imageUrl?.startsWith("data:") ? "" : item.imageUrl ?? "");
                          }}
                          title="Change photo"
                          className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center hover:border-[var(--accent)]"
                        >
                          {item.imageUrl ? (
                            <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                          ) : (
                            <ImagePlus className="h-4 w-4 text-[var(--text-muted)]" />
                          )}
                        </button>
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

                    {/* Inventory & Low-Stock Auto-Hide Control */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-dashed border-[var(--border-subtle)] text-[10px]">
                      <label className="inline-flex items-center gap-1.5 font-bold text-[var(--text-muted)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(item.trackInventory)}
                          onChange={(e) => void toggleInventory(item, e.target.checked)}
                          className="h-3.5 w-3.5 accent-[var(--accent)]"
                        />
                        Track Stock
                      </label>

                      {item.trackInventory && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono font-extrabold ${
                              (item.stockQty ?? 0) === 0
                                ? "bg-[var(--status-urgent-bg)] text-[var(--status-urgent)]"
                                : (item.stockQty ?? 0) <= (item.lowStockThreshold ?? 5)
                                ? "bg-[var(--status-warn-bg)] text-[var(--status-warn)]"
                                : "bg-[var(--status-ok-bg)] text-[var(--status-ok)]"
                            }`}
                          >
                            {(item.stockQty ?? 0) === 0 ? "Sold Out" : `${item.stockQty} left`}
                          </span>
                          <button
                            type="button"
                            onClick={() => void quickRestock(item, -1)}
                            className="h-6 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 font-mono font-bold"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            onClick={() => void quickRestock(item, 5)}
                            className="h-6 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 font-mono font-bold text-[var(--status-ok)]"
                          >
                            +5
                          </button>
                          <button
                            type="button"
                            onClick={() => void quickRestock(item, 10)}
                            className="h-6 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 font-mono font-bold text-[var(--status-ok)]"
                          >
                            +10
                          </button>
                          <label className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                            Low≤
                            <input
                              type="number"
                              min={0}
                              defaultValue={item.lowStockThreshold ?? 5}
                              onBlur={(e) => void updateThreshold(item, Number(e.target.value) || 0)}
                              className="h-6 w-10 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 text-center font-mono"
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    {editingPhotoId === item.id && (
                      <div className="flex items-center gap-2 pt-1 border-t border-dashed border-[var(--border-subtle)]">
                        <input
                          placeholder="Paste image URL..."
                          value={editPhotoUrl}
                          onChange={(e) => setEditPhotoUrl(e.target.value)}
                          className="h-9 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void saveEditPhotoUrl(item.id)}
                          className="h-9 rounded-lg px-3 text-[11px] font-bold text-white"
                          style={{ background: "var(--accent)" }}
                        >
                          Save
                        </button>
                        <input
                          ref={editFileRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => void handleUploadEdit(item.id, e.target.files?.[0])}
                        />
                        <button
                          type="button"
                          onClick={() => editFileRef.current?.click()}
                          className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-bold"
                        >
                          Upload
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
            );
          })}
        </div>
      </div>
    </DrawerSheet>
  );
}
