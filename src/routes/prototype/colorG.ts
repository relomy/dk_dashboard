// PROTOTYPE (throwaway): colour-mode helpers for G.
// FLAG: hue derivation copies TeamChip (atoms.tsx): hash of the key, not a real palette. Position hues are
// hand-picked and low-saturation. Real team colours would need a palette.
import type { Sport } from "./dataG";

export function hueOf(key: string): number {
  let hue = 0;
  for (const char of key) hue = (hue * 31 + char.charCodeAt(0)) % 360;
  return hue;
}

const NBA_FAMILY: Record<string, number> = {
  PG: 215,
  SG: 215,
  G: 215,
  SF: 150,
  PF: 150,
  F: 150,
  C: 25,
  UTIL: 280,
};
const NFL_FAMILY: Record<string, number> = {
  QB: 350,
  RB: 150,
  WR: 215,
  TE: 40,
  DST: 270,
  FLEX: 320,
};

/** Hue of a slot's position family; null for golf (and unknown codes). */
export function positionHue(sport: Sport, slot: string): number | null {
  if (sport === "golf") return null;
  return (sport === "nfl" ? NFL_FAMILY : NBA_FAMILY)[slot] ?? null;
}
