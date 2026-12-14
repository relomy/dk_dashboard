import { classifyGameStatus } from "./livePlayers";
import { classifyValueTier, type ValueTier } from "./playerPresentation";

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
  DST: "purple",
  DEF: "purple",
};

/** Whether a lineup slot is the Showdown Captain. */
export function isCaptainSlot(slot: string): boolean {
  return slot.trim().toUpperCase() === "CPT";
}

/** The hue of a position's family; a Showdown slot (CPT, FLEX) falls back to none unless its family is known. */
export function positionHue(sport: string, position: string): PositionHue {
  const key = position.trim().toUpperCase();
  switch (sport.toLowerCase()) {
    case "nba":
      return NBA_HUES[key] ?? "none";
    case "nfl":
      return NFL_HUES[key] ?? "none";
    default:
      return "none";
  }
}

export type ValuePillState =
  | { kind: "hidden" }
  | { kind: "final"; tier: ValueTier }
  | { kind: "live-projected"; tier: ValueTier }
  | { kind: "live-outlined" };

export interface ValuePillInput {
  sport: string;
  slot: string;
  /** The player's game status text, as the feed sends it. */
  gameStatus: string | null | undefined;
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
  const status = classifyGameStatus(input.gameStatus);
  if (status === "final") {
    return { kind: "final", tier: classifyValueTier(input.value) };
  }
  if (status !== "in-progress") return { kind: "hidden" };
  const noProjectionSport =
    input.sport.toLowerCase() === "golf" || isCaptainSlot(input.slot);
  const salary = input.salary;
  if (
    noProjectionSport ||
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
