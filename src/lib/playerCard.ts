/** Hue token per position family; `none` for golf, which has no positions. */
export type PositionHue =
  | "blue"
  | "orange"
  | "lime"
  | "slate"
  | "pink"
  | "purple"
  | "teal"
  | "none";

const NBA_HUES: Record<string, PositionHue> = {
  PG: "blue",
  SG: "blue",
  G: "blue",
  SF: "orange",
  PF: "orange",
  F: "orange",
  C: "lime",
  UTIL: "slate",
};

const NFL_HUES: Record<string, PositionHue> = {
  QB: "blue",
  RB: "orange",
  WR: "pink",
  TE: "lime",
  K: "teal",
  FLEX: "slate",
  "S-FLEX": "slate",
  DST: "purple",
};

/** Slot hues per sport; CFB shares the NFL slots. Golf and unknown sports are absent: no hue. */
const SLOT_HUES: Record<string, Record<string, PositionHue>> = {
  nba: NBA_HUES,
  nfl: NFL_HUES,
  cfb: NFL_HUES,
};

/** Display labels that differ from the slot text, to fit the chip. */
const SLOT_LABELS: Record<string, string> = { "S-FLEX": "SFLX" };

export interface SlotChip {
  label: string;
  hue: PositionHue;
  /** The Showdown Captain slot, drawn as the rainbow chip. */
  captain: boolean;
}

/** What a lineup slot's chip shows: its label, position-family hue, and whether it is the Showdown Captain. */
export function slotChip(sport: string, slot: string): SlotChip {
  const key = slot.trim().toUpperCase();
  if (key === "CPT") return { label: "CPT", hue: "none", captain: true };
  return {
    label: SLOT_LABELS[key] ?? key,
    hue: SLOT_HUES[sport.trim().toLowerCase()]?.[key] ?? "none",
    captain: false,
  };
}

/** The sport a slate is played under: "nflshowdown" is "nfl". */
export function baseSport(sport: string): string {
  return sport
    .trim()
    .toLowerCase()
    .replace(/showdown$/, "");
}
