"use client";

import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, Sparkles, Star } from "lucide-react";

const CONFETTI_COLORS = ["#C25934", "#15803D", "#EAB308", "#3B82F6", "#EC4899", "#F97316"];

/**
 * 1. First-time welcome splash for guests visiting the QR menu.
 */
export function WelcomeSplash({
  show,
  name,
  tagline,
  monogram,
  onDone,
}: {
  show: boolean;
  name: string;
  tagline: string;
  monogram: string;
  onDone: () => void;
}) {
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(onDone, 2800);
    return () => clearTimeout(t);
  }, [show, onDone]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          onClick={onDone}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[var(--bg-canvas)]/98 p-6 text-center backdrop-blur-md cursor-pointer"
        >
          <motion.div
            initial={{ scale: 0.65, y: 18, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 18 }}
            className="flex flex-col items-center max-w-xs"
          >
            <motion.div
              animate={{ rotate: [0, -6, 6, 0], scale: [1, 1.06, 1] }}
              transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 0.6 }}
              className="flex h-20 w-20 items-center justify-center rounded-3xl text-2xl font-extrabold text-white shadow-xl"
              style={{ background: "var(--accent)" }}
            >
              {monogram}
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3.5 py-1 text-xs font-extrabold text-[var(--accent)]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Welcome!
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="mt-3 text-2xl font-extrabold tracking-tight"
            >
              {name}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.45 }}
              className="mt-1.5 text-sm text-[var(--text-muted)]"
            >
              {tagline}
            </motion.p>

            <motion.span
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              className="mt-7 inline-flex h-11 items-center rounded-2xl px-5 text-xs font-extrabold text-white shadow-md"
              style={{ background: "var(--accent)" }}
            >
              Tap to Explore Menu →
            </motion.span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * 2. Brief celebratory confetti burst (used after Order Placed & Payment Confirmed).
 */
export function ConfettiBurst({
  show,
  title,
  subtitle,
  tone = "ok",
  onDone,
}: {
  show: boolean;
  title: string;
  subtitle?: string;
  tone?: "ok" | "accent";
  onDone: () => void;
}) {
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(onDone, 1750);
    return () => clearTimeout(t);
  }, [show, onDone]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onDone}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-6 cursor-pointer overflow-hidden"
        >
          {/* Floating confetti particles */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {Array.from({ length: 18 }).map((_, i) => {
              const angle = (i / 18) * Math.PI * 2;
              const dist = 110 + (i % 3) * 45;
              const tx = Math.cos(angle) * dist;
              const ty = Math.sin(angle) * dist - 20;
              return (
                <motion.span
                  key={i}
                  initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                  animate={{ x: tx, y: ty, scale: [0, 1.15, 0.8], opacity: [1, 1, 0], rotate: i * 40 }}
                  transition={{ duration: 1.15, ease: "easeOut" }}
                  style={{ backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length] }}
                  className="absolute h-3 w-3 rounded-sm"
                />
              );
            })}
          </div>

          <motion.div
            initial={{ scale: 0.7, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 18 }}
            className="relative z-10 flex flex-col items-center rounded-3xl card-surface px-7 py-6 text-center shadow-2xl max-w-xs"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 300, delay: 0.1 }}
              className="flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg"
              style={{ background: tone === "ok" ? "#15803D" : "var(--accent)" }}
            >
              <CheckCircle2 className="h-9 w-9" />
            </motion.div>
            <h3 className="mt-4 text-lg font-extrabold tracking-tight">{title}</h3>
            {subtitle && (
              <p className="mt-1 text-xs text-[var(--text-muted)]">{subtitle}</p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * 3. Golden star-burst celebration after submitting a review.
 */
export function ReviewThankYouBurst({
  show,
  stars,
  onDone,
}: {
  show: boolean;
  stars: number;
  onDone: () => void;
}) {
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(onDone, 2100);
    return () => clearTimeout(t);
  }, [show, onDone]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onDone}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-6 cursor-pointer overflow-hidden"
        >
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {Array.from({ length: 10 }).map((_, i) => {
              const angle = (i / 10) * Math.PI * 2;
              const tx = Math.cos(angle) * 120;
              const ty = Math.sin(angle) * 100 - 30;
              return (
                <motion.span
                  key={i}
                  initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                  animate={{ x: tx, y: ty, scale: [0, 1.3, 0.7], opacity: [1, 1, 0], rotate: 180 }}
                  transition={{ duration: 1.3, ease: "easeOut" }}
                  className="absolute text-amber-400"
                >
                  <Star className="h-5 w-5 fill-amber-400" />
                </motion.span>
              );
            })}
          </div>

          <motion.div
            initial={{ scale: 0.72, y: 18 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", stiffness: 250, damping: 18 }}
            className="relative z-10 flex flex-col items-center rounded-3xl card-surface px-7 py-6 text-center shadow-2xl max-w-xs"
          >
            <div className="flex items-center gap-1 text-amber-400">
              {Array.from({ length: stars }).map((_, i) => (
                <motion.span
                  key={i}
                  initial={{ scale: 0, y: 8 }}
                  animate={{ scale: 1, y: 0 }}
                  transition={{ delay: i * 0.08, type: "spring", stiffness: 320 }}
                >
                  <Star className="h-7 w-7 fill-amber-400" />
                </motion.span>
              ))}
            </div>
            <h3 className="mt-4 text-lg font-extrabold tracking-tight">
              You made our day!
            </h3>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Thank you for sharing your warm review with our café team.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
