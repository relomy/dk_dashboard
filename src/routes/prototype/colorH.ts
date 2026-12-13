// PROTOTYPE (throwaway): H's outlined position chips and capped ownership steps.
// FLAG: chip hues are Tailwind palette colours, not tokens (no token exists for them). They avoid the value
// palette (sky, emerald, zinc, rose) and ownership amber. Dark theme only, as the app has no light palette.
import type { Sport } from "./dataG";

const BLUE = "border-blue-400/60 text-blue-300";
const ORANGE = "border-orange-400/60 text-orange-300";
const PINK = "border-pink-400/60 text-pink-300";
const LIME = "border-lime-400/60 text-lime-300";
const SLATE = "border-slate-400/60 text-slate-300";
const PURPLE = "border-purple-400/60 text-purple-300";

const NBA: Record<string, string> = {
  PG: BLUE,
  SG: BLUE,
  G: BLUE,
  SF: ORANGE,
  PF: ORANGE,
  F: ORANGE,
  C: LIME,
  UTIL: SLATE,
};
const NFL: Record<string, string> = {
  QB: BLUE,
  RB: ORANGE,
  WR: PINK,
  TE: LIME,
  FLEX: SLATE,
  DST: PURPLE,
};

/** Classes for a slot's chip; null for golf (and unknown codes). */
export function chipClass(sport: Sport, slot: string): string | null {
  if (sport === "golf") return null;
  return (sport === "nfl" ? NFL : NBA)[slot] ?? null;
}

/**
 * Ownership tint step, capped at own-3 (36% amber) so the light foreground text stays legible on the
 * strongest tint. Three steps over the whole range instead of G's five.
 */
export function ownStep(own: number): string {
  if (own < 15) return "bg-own-1";
  if (own < 35) return "bg-own-2";
  return "bg-own-3";
}
