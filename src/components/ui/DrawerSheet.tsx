"use client";

import React from "react";
import { Drawer } from "vaul";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DrawerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  side?: "right" | "bottom";
  widthClass?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

export function DrawerSheet({
  open,
  onOpenChange,
  title,
  description,
  side = "right",
  widthClass = "sm:max-w-[540px]",
  headerRight,
  children,
}: DrawerSheetProps) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} direction={side}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <Drawer.Content
          className={cn(
            "fixed z-50 flex flex-col bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl outline-none border-[var(--border-subtle)]",
            side === "right"
              ? cn("inset-y-0 right-0 h-full w-full border-l", widthClass)
              : "inset-x-0 bottom-0 max-h-[90vh] w-full rounded-t-3xl border-t"
          )}
        >
          {side === "bottom" && (
            <div className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-[var(--border-strong)]" />
          )}
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
            <div className="min-w-0">
              <Drawer.Title className="text-lg font-bold tracking-tight">
                {title}
              </Drawer.Title>
              {description && (
                <Drawer.Description className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {description}
                </Drawer.Description>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {headerRight}
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close panel"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
