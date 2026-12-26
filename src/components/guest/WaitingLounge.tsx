"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Brain, Gamepad2, RotateCcw, Sparkles, Trophy } from "lucide-react";

const FOOD_EMOJIS = ["☕", "🥐", "🍕", "🍰", "🧋", "🍟"];

interface CardItem {
  id: number;
  emoji: string;
  flipped: boolean;
  matched: boolean;
}

function createShuffledDeck(): CardItem[] {
  const pairs = [...FOOD_EMOJIS, ...FOOD_EMOJIS];
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  return pairs.map((emoji, id) => ({ id, emoji, flipped: false, matched: false }));
}

const TRIVIA = [
  {
    q: "Which Indian state grows the most coffee?",
    options: ["Kerala", "Karnataka", "Assam", "Tamil Nadu"],
    answer: 1,
    fact: "Karnataka produces over 70% of India's coffee — Chikmagalur & Coorg are famous worldwide!",
  },
  {
    q: "What gives saffron its signature golden color?",
    options: ["Curcumin", "Crocin", "Saffronin", "Beta-carotene"],
    answer: 1,
    fact: "Crocin is the rare natural pigment inside hand-picked Kashmir saffron threads.",
  },
  {
    q: "How many hours is our classic Cold Brew steeped?",
    options: ["2 hours", "6 hours", "18 hours", "48 hours"],
    answer: 2,
    fact: "Slow cold-steeping for 18 hours drops acidity by ~65% for a silky chocolatey finish.",
  },
  {
    q: "Which country drinks the most coffee per person?",
    options: ["USA", "Italy", "Finland", "Brazil"],
    answer: 2,
    fact: "Finns average around 4 cups a day — nearly 12 kg of coffee per person every year!",
  },
  {
    q: "Where does classic Margherita pizza get its name?",
    options: ["A town", "Queen Margherita", "A cheese", "A tomato farm"],
    answer: 1,
    fact: "Created in Naples in 1889 with red tomato, white mozzarella & green basil like Italy's flag.",
  },
  {
    q: "What does 'Tiramisu' literally translate to in Italian?",
    options: ["Sweet layer", "Pick me up", "Coffee cloud", "Morning cake"],
    answer: 1,
    fact: "Named for the gentle lift of espresso & cocoa layered with whipped mascarpone.",
  },
];

const CAFE_NOTES = [
  "Espresso shots have less caffeine than a full mug of filter coffee — it's just more concentrated!",
  "Croissant dough gets folded over butter 27+ times to create those airy golden layers.",
  "Pairing warm cardamom with espresso softens bitterness and adds a calming sweet aroma.",
  "Tip: Enter your mobile in your cart to earn stamps — 10 orders unlock up to 50% off!",
];

export function WaitingLounge({ tableCode }: { tableCode: string }) {
  const [tab, setTab] = useState<"game" | "trivia" | "notes">("game");

  // Memory Match state
  const [deck, setDeck] = useState<CardItem[]>(() => createShuffledDeck());
  const [picked, setPicked] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [bestMoves, setBestMoves] = useState<number | null>(null);
  const [won, setWon] = useState(false);

  // Trivia state
  const [qIdx, setQIdx] = useState(0);
  const [selectedAns, setSelectedAns] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("ros-memory-best");
      if (saved) setBestMoves(Number(saved));
    } catch {}
  }, []);

  const resetGame = () => {
    setDeck(createShuffledDeck());
    setPicked([]);
    setMoves(0);
    setWon(false);
  };

  const flipCard = (idx: number) => {
    if (picked.length === 2 || deck[idx].flipped || deck[idx].matched) return;
    const nextDeck = deck.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    const nextPicked = [...picked, idx];
    setDeck(nextDeck);
    setPicked(nextPicked);

    if (nextPicked.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [a, b] = nextPicked;
      if (nextDeck[a].emoji === nextDeck[b].emoji) {
        setTimeout(() => {
          setDeck((prev) => {
            const updated = prev.map((c, i) =>
              i === a || i === b ? { ...c, matched: true } : c
            );
            if (updated.every((c) => c.matched)) {
              setWon(true);
              setBestMoves((prevBest) => {
                const best = prevBest === null ? nextMoves : Math.min(prevBest, nextMoves);
                try {
                  localStorage.setItem("ros-memory-best", String(best));
                } catch {}
                return best;
              });
            }
            return updated;
          });
          setPicked([]);
        }, 280);
      } else {
        setTimeout(() => {
          setDeck((prev) =>
            prev.map((c, i) => (i === a || i === b ? { ...c, flipped: false } : c))
          );
          setPicked([]);
        }, 650);
      }
    }
  };

  const currentTrivia = TRIVIA[qIdx % TRIVIA.length];

  return (
    <div className="rounded-3xl card-surface p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
          <Sparkles className="h-4 w-4 text-[var(--accent)]" />
          While You Wait
        </span>
        <div className="inline-flex rounded-xl bg-[var(--bg-elevated)] p-0.5 border border-[var(--border-subtle)]">
          {[
            { id: "game" as const, label: "Game", icon: <Gamepad2 className="h-3.5 w-3.5" /> },
            { id: "trivia" as const, label: "Quiz", icon: <Brain className="h-3.5 w-3.5" /> },
            { id: "notes" as const, label: "Tips", icon: <Sparkles className="h-3.5 w-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition ${
                tab === t.id
                  ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm"
                  : "text-[var(--text-muted)]"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: Food Memory Match */}
      {tab === "game" && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] font-semibold">
            <span>Match the 6 café pairs! • Moves: <strong className="font-mono text-[var(--text-primary)]">{moves}</strong></span>
            <div className="flex items-center gap-2">
              {bestMoves !== null && (
                <span className="inline-flex items-center gap-1 text-amber-500 font-bold">
                  <Trophy className="h-3 w-3" /> {bestMoves}
                </span>
              )}
              <button
                type="button"
                onClick={resetGame}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] px-2 py-1 text-[10px] font-bold text-[var(--text-primary)]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {deck.map((card, idx) => (
              <motion.button
                key={card.id}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => flipCard(idx)}
                className={`flex h-12 sm:h-14 items-center justify-center rounded-2xl border-2 text-2xl transition ${
                  card.matched
                    ? "border-[var(--status-ok)] bg-[var(--status-ok-bg)]"
                    : card.flipped
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                }`}
              >
                {card.flipped || card.matched ? card.emoji : "?"}
              </motion.button>
            ))}
          </div>

          {won && (
            <div className="rounded-xl bg-[var(--status-ok-bg)] px-3 py-2 text-center text-xs font-extrabold text-[var(--status-ok)]">
              You matched all pairs in {moves} moves! Play again?
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Foodie Trivia */}
      {tab === "trivia" && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] font-semibold">
            <span>Question {(qIdx % TRIVIA.length) + 1}/{TRIVIA.length}</span>
            <span className="font-mono font-bold text-[var(--accent)]">Score: {score}</span>
          </div>
          <p className="text-sm font-extrabold leading-snug">{currentTrivia.q}</p>
          <div className="grid grid-cols-2 gap-2">
            {currentTrivia.options.map((opt, i) => {
              const chosen = selectedAns === i;
              const correct = i === currentTrivia.answer;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={selectedAns !== null}
                  onClick={() => {
                    setSelectedAns(i);
                    if (i === currentTrivia.answer) setScore((s) => s + 1);
                  }}
                  className={`min-h-11 rounded-xl border-2 px-2.5 text-xs font-bold transition ${
                    selectedAns === null
                      ? "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent)]"
                      : correct
                      ? "border-[var(--status-ok)] bg-[var(--status-ok-bg)] text-[var(--status-ok)]"
                      : chosen
                      ? "border-[var(--status-urgent)] bg-[var(--status-urgent-bg)] text-[var(--status-urgent)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] opacity-55"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {selectedAns !== null && (
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3 text-xs space-y-2">
              <p className="text-[var(--text-muted)] leading-snug">
                <strong className="text-[var(--text-primary)]">
                  {selectedAns === currentTrivia.answer ? "Spot on! " : "Fun fact: "}
                </strong>
                {currentTrivia.fact}
              </p>
              <button
                type="button"
                onClick={() => {
                  setQIdx((q) => q + 1);
                  setSelectedAns(null);
                }}
                className="h-9 w-full rounded-xl text-xs font-extrabold text-white"
                style={{ background: "var(--accent)" }}
              >
                Next Question →
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Café Notes & Quick Add-On */}
      {tab === "notes" && (
        <div className="space-y-2">
          {CAFE_NOTES.map((note, idx) => (
            <div
              key={idx}
              className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-muted)] leading-snug"
            >
              {note}
            </div>
          ))}
          <Link
            href={`/t/${encodeURIComponent(tableCode)}`}
            className="flex h-10 w-full items-center justify-center rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] text-xs font-extrabold text-[var(--accent)]"
          >
            Craving a drink or dessert? Add from Menu →
          </Link>
        </div>
      )}
    </div>
  );
}
