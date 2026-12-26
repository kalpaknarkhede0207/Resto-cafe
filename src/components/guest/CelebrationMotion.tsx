"use client";

import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, ExternalLink, Sparkles, Star } from "lucide-react";

const CONFETTI_COLORS = ["#C25934", "#15803D", "#EAB308", "#3B82F6", "#EC4899", "#F97316"];

/**
 * 1. Smooth animated Welcome Splash shown once per fresh QR visit session
 *    (waits until menu data has finished loading before mounting!).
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
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [show, onDone]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.32 }}
          onClick={onDone}
          className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-[var(--bg-canvas)]/98 p-6 text-center backdrop-blur-md cursor-pointer"
        >
          <motion.div
            initial={{ scale: 0.65, y: 18, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 18 }}
            className="flex flex-col items-center max-w-xs"
          >
            <motion.div
              animate={{ rotate: [0, -6, 6, 0], scale: [1, 1.06, 1] }}
              transition={{ duration: 1.5, repeat: Infinity, repeatDelay: 0.5 }}
              className="flex h-20 w-20 items-center justify-center rounded-3xl text-2xl font-extrabold text-white shadow-xl"
              style={{ background: "var(--accent)" }}
            >
              {monogram}
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.18 }}
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3.5 py-1 text-xs font-extrabold text-[var(--accent)]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Welcome!
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28 }}
              className="mt-3 text-2xl font-extrabold tracking-tight"
            >
              {name}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.42 }}
              className="mt-1.5 text-sm text-[var(--text-muted)]"
            >
              {tagline}
            </motion.p>

            <motion.span
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.65 }}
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
 * 2. Celebratory confetti burst (used after Order Placed & Payment Confirmed).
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
    const t = setTimeout(onDone, 2200);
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
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-6 cursor-pointer overflow-hidden"
        >
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {Array.from({ length: 20 }).map((_, i) => {
              const angle = (i / 20) * Math.PI * 2;
              const dist = 105 + (i % 3) * 42;
              const tx = Math.cos(angle) * dist;
              const ty = Math.sin(angle) * dist - 18;
              return (
                <motion.span
                  key={i}
                  initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                  animate={{ x: tx, y: ty, scale: [0, 1.2, 0.85], opacity: [1, 1, 0], rotate: i * 40 }}
                  transition={{ duration: 1.35, ease: "easeOut" }}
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
            transition={{ type: "spring", stiffness: 250, damping: 18 }}
            className="relative z-10 flex flex-col items-center rounded-3xl card-surface px-7 py-6 text-center shadow-2xl max-w-xs"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 300, delay: 0.08 }}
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
 * 3. Golden star-burst celebration after submitting a review,
 *    with optional smart-routed Google Review prompt.
 */
export function ReviewThankYouBurst({
  show,
  stars,
  googleReviewUrl,
  onDone,
}: {
  show: boolean;
  stars: number;
  googleReviewUrl?: string | null;
  onDone: () => void;
}) {
  useEffect(() => {
    if (!show) return;
    // Keep open longer when Google Review button is shown so guest can tap it
    const t = setTimeout(onDone, googleReviewUrl ? 7000 : 2500);
    return () => clearTimeout(t);
  }, [show, googleReviewUrl, onDone]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onDone}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-6 cursor-pointer overflow-hidden"
        >
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {Array.from({ length: 12 }).map((_, i) => {
              const angle = (i / 12) * Math.PI * 2;
              const tx = Math.cos(angle) * 120;
              const ty = Math.sin(angle) * 100 - 25;
              return (
                <motion.span
                  key={i}
                  initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                  animate={{ x: tx, y: ty, scale: [0, 1.3, 0.7], opacity: [1, 1, 0], rotate: 180 }}
                  transition={{ duration: 1.4, ease: "easeOut" }}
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
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 flex flex-col items-center rounded-3xl card-surface px-6 py-6 text-center shadow-2xl max-w-xs w-full"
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
              {googleReviewUrl
                ? "Loved your visit? Share a quick review on Google too!"
                : "Thank you for sharing your warm feedback with our team."}
            </p>
            {googleReviewUrl && (
              <a
                href={googleReviewUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#1D4ED8] px-4 text-xs font-extrabold text-white shadow-md"
              >
                <ExternalLink className="h-4 w-4" />
                Post on Google Reviews
              </a>
            )}
            <button
              type="button"
              onClick={onDone}
              className="mt-2.5 text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Close
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
