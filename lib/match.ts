import type { Habits } from "./types.ts";

export type Match = { score: number; good: string[]; talk: string[] };

/**
 * Compatibility of two people, 0-100, or null when they rule each other out.
 * Symmetric: score(a, b) === score(b, a).
 */
export function match(a: Habits, b: Habits): Match | null {
  if (a.city !== b.city) return null;
  if (a.wants !== "any" && a.wants !== b.gender) return null;
  if (b.wants !== "any" && b.wants !== a.gender) return null;
  if ((a.vegHome && b.food === "nonveg") || (b.vegHome && a.food === "nonveg")) return null;

  const good: string[] = [];
  const talk: string[] = [];
  let score = 0;
  const add = (weight: number, fit: number, yes: string, no: string) => {
    score += weight * fit;
    if (fit >= 0.8) good.push(yes);
    else if (fit <= 0.5) talk.push(no);
  };

  // Full marks within 10% of each other, none at 60% apart.
  const gap = Math.abs(a.budget - b.budget) / Math.max(a.budget, b.budget, 1);
  add(25, clamp(1 - (gap - 0.1) / 0.5), "Similar budget", "Budgets are far apart");

  const tidyGap = Math.abs(a.tidy - b.tidy);
  add(25, clamp(1 - tidyGap / 3), "Same idea of clean", "Different idea of clean");

  const smoke = [a.smoking, b.smoking];
  const smokeFit = a.smoking === b.smoking ? 1 : smoke.includes("home") && smoke.includes("never") ? 0 : 0.6;
  add(20, smokeFit, "Agree on smoking", "One smokes at home, one doesn't smoke");

  add(15, a.sleep === b.sleep ? 1 : 0.3, "Same sleep schedule", "Early riser and night owl");

  const level = { rarely: 0, sometimes: 1, often: 2 };
  add(15, 1 - Math.abs(level[a.guests] - level[b.guests]) / 2, "Agree on guests", "Different comfort with guests");

  return { score: Math.round(score), good, talk };
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));
