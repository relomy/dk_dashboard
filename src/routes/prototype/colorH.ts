// PROTOTYPE (throwaway): H's outlined position chips and capped ownership steps.
// FLAG: chip hues are Tailwind palette colours, not tokens (no token exists for them). They avoid the value
// palette (sky, emerald, zinc, rose) and ownership amber. Dark theme only, as the app has no light palette.
import type { Sport } from "./dataG";

const INDIGO = "border-indigo-400/60 text-indigo-300";
const VIOLET = "border-violet-400/60 text-violet-300";
const TEAL = "border-teal-400/60 text-teal-300";
const SLATE = "border-slate-400/60 text-slate-300";
const FUCHSIA = "border-fuchsia-400/60 text-fuchsia-300";
const BLUE = "border-blue-400/60 text-blue-300";

const NBA: Record<string, string> = {
  PG: INDIGO,
  SG: INDIGO,
  G: INDIGO,
  SF: VIOLET,
  PF: VIOLET,
  F: VIOLET,
  C: TEAL,
  UTIL: SLATE,
};
const NFL: Record<string, string> = {
  QB: INDIGO,
  RB: TEAL,
  WR: VIOLET,
  TE: FUCHSIA,
  FLEX: SLATE,
  DST: BLUE,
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
