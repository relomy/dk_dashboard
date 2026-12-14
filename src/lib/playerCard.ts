import { isGolfSport } from "./liveGolf";
import { classifyValueTier, type ValueTier } from "./playerPresentation";
import type { GameStatus } from "./liveModelTypes";

/** Hue token per position family; `none` for golf, which has no positions. */
export type PositionHue =
  | "blue"
  | "orange"
  | "lime"
  | "slate"
  | "pink"
  | "purple"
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

export type ValuePillState =
  | { kind: "hidden" }
  | { kind: "final"; tier: ValueTier }
  | { kind: "live-projected"; tier: ValueTier }
  | { kind: "live-outlined" };

export interface ValuePillInput {
  sport: string;
  slot: string;
  gameStatus: GameStatus | null;
  /** The player's value so far (points per 1000 salary). */
  value: number | null;
  /** The real-time projection in fantasy points. */
  projection: number | null;
  salary: number | null;
}

/**
 * Which value pill a player gets. Final shows the value in its own tier; live with a projection tints
 * the value by the tier of projected value (pace); live without one is outlined only; pre-game hides it.
 * A Showdown Captain and golf have no usable projection, so they take the outlined state.
 */
export function valuePillState(input: ValuePillInput): ValuePillState {
  if (input.gameStatus === "final") {
    return { kind: "final", tier: classifyValueTier(input.value) };
  }
  if (input.gameStatus !== "in-progress") return { kind: "hidden" };
  const noProjectionSport =
    isGolfSport(input.sport) || slotChip(input.sport, input.slot).captain;
  const salary = input.salary;
  if (
    noProjectionSport ||
    input.value === null ||
    input.projection === null ||
    salary === null ||
    salary <= 0
  ) {
    return { kind: "live-outlined" };
  }
  return {
    kind: "live-projected",
    tier: classifyValueTier(input.projection / (salary / 1000)),
  };
}
