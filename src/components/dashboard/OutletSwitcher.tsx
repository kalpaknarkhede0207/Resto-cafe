"use client";

import React, { useEffect, useState } from "react";
import { Building2, ChevronDown, Plus, X } from "lucide-react";

interface OutletItem {
  id: string;
  slug: string;
  name: string;
  monogram: string;
  tagline: string;
}

export function OutletSwitcher({ currentName }: { currentName: string }) {
  const [open, setOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [outlets, setOutlets] = useState<OutletItem[]>([]);
  const [activeId, setActiveId] = useState("default");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/outlets", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.outlets) {
          setOutlets(d.outlets);
          setActiveId(d.activeRestaurantId || "default");
        }
      })
      .catch(() => {});
  }, []);

  const handleSwitch = async (restaurantId: string) => {
    setOpen(false);
    if (restaurantId === activeId) return;
    const res = await fetch("/api/outlets/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId }),
    });
    if (res.ok) {
      window.location.reload();
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/outlets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), slug: slug.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create outlet");
        return;
      }
      setAddOpen(false);
      setName("");
      setSlug("");
      await handleSwitch(data.outlet.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-[10px] font-bold hover:border-[var(--accent)]"
        title="Switch or add café outlet"
      >
        <Building2 className="h-3 w-3 text-[var(--accent)]" />
        <span className="max-w-[90px] truncate hidden sm:inline">{currentName}</span>
        <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
      </button>

      {open && (
        <div className="absolute left-0 top-10 z-50 w-56 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 shadow-xl">
          <p className="px-2 py-1 text-[9px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
            Outlets ({outlets.length})
          </p>
          {outlets.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => void handleSwitch(o.id)}
              className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-bold transition ${
                o.id === activeId
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <span className="truncate">{o.name}</span>
              <span className="font-mono text-[9px] text-[var(--text-muted)]">/{o.slug}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setAddOpen(true);
            }}
            className="mt-1 flex w-full items-center gap-1.5 rounded-xl border border-dashed border-[var(--border-strong)] px-2.5 py-2 text-xs font-bold text-[var(--accent)] hover:bg-[var(--bg-elevated)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add New Outlet
          </button>
        </div>
      )}

      {addOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-sm rounded-3xl card-surface p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">Add Café Outlet</h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-1 text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              placeholder="Outlet Name (e.g. Bandra Branch)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold"
            />
            <input
              placeholder="URL Slug (optional, e.g. bandra)"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 font-mono text-xs"
            />
            <p className="text-[10px] text-[var(--text-muted)]">
              Guests scan <span className="font-mono">/t/&#123;slug&#125;/T-01</span>. Starter tables T-01..T-04 are created automatically.
            </p>
            {error && <p className="text-xs font-bold text-[var(--status-urgent)]">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="h-11 w-full rounded-xl text-xs font-extrabold text-white"
              style={{ background: "var(--accent)" }}
            >
              {busy ? "Creating..." : "Create & Switch Outlet"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
