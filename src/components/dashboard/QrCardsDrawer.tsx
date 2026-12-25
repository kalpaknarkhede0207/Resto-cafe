"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, Printer } from "lucide-react";
import type { FloorTableDTO, SerializedSettings } from "@/lib/types";
import { DrawerSheet } from "@/components/ui/DrawerSheet";

interface QrCardsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tables: FloorTableDTO[];
  settings: SerializedSettings;
}

export function QrCardsDrawer({ open, onOpenChange, tables, settings }: QrCardsDrawerProps) {
  const [qrs, setQrs] = useState<Record<string, string>>({});
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    if (!open) return;
    const configured = settings.publicBaseUrl?.trim().replace(/\/+$/, "");
    const envBase = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
    const base = configured || envBase || window.location.origin;
    setOrigin(base);
    tables.forEach((t) => {
      const url = `${base}/t/${encodeURIComponent(t.code)}`;
      fetch(`/api/qr?data=${encodeURIComponent(url)}&size=220`)
        .then((r) => r.json())
        .then((d) => {
          if (d.dataUrl) setQrs((prev) => ({ ...prev, [t.id]: d.dataUrl }));
        })
        .catch(() => {});
    });
  }, [open, tables, settings.publicBaseUrl]);

  return (
    <DrawerSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Table QR Ordering Cards"
      description="Guests scan these codes to order, call waiter, track stamps & rate"
      widthClass="sm:max-w-[660px]"
      headerRight={
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-white"
          style={{ background: "var(--accent)" }}
        >
          <Printer className="h-4 w-4" />
          Print Sheet
        </button>
      }
    >
      {origin.includes("localhost") && (
        <div className="no-print mb-3 rounded-2xl border border-[var(--status-warn)]/40 bg-[var(--status-warn-bg)] px-3.5 py-2.5 text-xs text-[var(--status-warn)]">
          <strong>Before printing table QRs:</strong> These codes currently point to{" "}
          <span className="font-mono">{origin}</span>. Set your live deployed domain inside{" "}
          <strong>Settings → Public App URL</strong>.
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {tables.map((t) => {
          const url = `/t/${encodeURIComponent(t.code)}`;
          return (
            <div
              key={t.id}
              className="flex flex-col items-center rounded-2xl border border-[var(--border-subtle)] bg-white p-4 text-center text-[#1C1917] shadow-sm"
            >
              <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                {settings.name}
              </span>
              <span className="mt-0.5 text-lg font-extrabold">
                {t.code} • {t.label}
              </span>
              <div className="my-3 flex h-40 w-40 items-center justify-center rounded-xl border border-neutral-200 p-2">
                {qrs[t.id] ? (
                  <img src={qrs[t.id]} alt={`QR for ${t.code}`} className="h-full w-full" />
                ) : (
                  <span className="text-[10px] text-neutral-400">Generating QR...</span>
                )}
              </div>
              <p className="text-[11px] font-semibold text-neutral-600">
                Scan to Order • Call Waiter • Rate
              </p>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="no-print mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#C25934] hover:underline"
              >
                Open Guest View <ExternalLink className="h-3 w-3" />
              </a>
              {origin && (
                <p className="mt-1 font-mono text-[9px] text-neutral-400 truncate max-w-full">
                  {origin}{url}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </DrawerSheet>
  );
}
