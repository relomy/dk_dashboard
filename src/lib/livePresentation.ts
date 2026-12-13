import {
  isSamePlayer,
  type GameStatus,
  type GolferLiveGolf,
  type LiveLineupPlayer,
  type LivePoolPlayer,
  type LiveSwingPlayer,
  type LiveTrainCloseness,
} from "./liveModel";
import { formatToPar } from "./format";

// How the Live views label and show what the view model holds: train closeness, the lineup
// ownership hint, lineup groups, HAVE/FADE and hidden values.

/** "identical" when every slot is shared, else "share N of M"; null when the producer gave no `min_shared_slots`. */
export function trainClosenessLabel(
  closeness: LiveTrainCloseness | null,
): string | null {
  if (!closeness) return null;
  return closeness.identical
    ? "identical"
    : `share ${closeness.minShared} of ${closeness.slotCount}`;
}

/** Average per-player ownership of a lineup (summed ownership over its slot count). Null without either. */
export function averageLineupOwnership(
  lineupOwnershipPct: number | null,
  slotCount: number,
): number | null {
  if (lineupOwnershipPct === null || slotCount <= 0) return null;
  return lineupOwnershipPct / slotCount;
}

export type LineupOwnershipHint = "chalky" | "balanced" | "contrarian";

/**
 * How chalky a lineup is, from its summed ownership over its slot count (the prototype's thresholds):
 * an average of 50% a slot or more is chalky, 20% or less is contrarian. Null without ownership or slots.
 */
export function lineupOwnershipHint(
  lineupOwnershipPct: number | null,
  slotCount: number,
): LineupOwnershipHint | null {
  const average = averageLineupOwnership(lineupOwnershipPct, slotCount);
  if (average === null) return null;
  if (average >= 50) return "chalky";
  if (average <= 20) return "contrarian";
  return "balanced";
}

export interface LineupGroup {
  gameStatus: GameStatus;
  label: "Playing now" | "Yet to play" | "Done";
  players: LiveLineupPlayer[];
}

/**
 * A lineup grouped for display: Playing now (in progress), Yet to play (pre-game, or no game status)
 * and Done (final), in that order and each in lineup order. Empty groups are left out.
 */
export function groupLineup(players: LiveLineupPlayer[]): LineupGroup[] {
  const groups: LineupGroup[] = [
    { gameStatus: "in-progress", label: "Playing now", players: [] },
    { gameStatus: "pre-game", label: "Yet to play", players: [] },
    { gameStatus: "final", label: "Done", players: [] },
  ];
  for (const player of players) {
    const status = player.gameStatus ?? "pre-game";
    groups.find((group) => group.gameStatus === status)?.players.push(player);
  }
  return groups.filter((group) => group.players.length > 0);
}

/**
 * A swing player against the lineup in focus (a VIP, or a Train on the Trains view): HAVE when the
 * lineup rosters them (`isSamePlayer`), FADE when it does not; null without a focused lineup.
 */
export function haveOrFade(
  lineup: LiveLineupPlayer[] | null,
  swing: Pick<LiveSwingPlayer, "name" | "playerKey">,
): "have" | "fade" | null {
  if (!lineup) return null;
  return lineup.some((player) => isSamePlayer(player, swing)) ? "have" : "fade";
}

/** Holes completed, else the tee time before the golfer starts; null with neither. */
export function thruOrTeeTime(liveGolf: GolferLiveGolf | null): string | null {
  return liveGolf?.thru ?? liveGolf?.teeTime ?? null;
}

/**
 * A golfer's Live golf inline, "T5 · 14" (the tee time before they start), with the score to par between
 * them when `toPar` asks for it ("T5 · −6 · 14"); null with nothing to show.
 */
export function liveGolfLabel(
  liveGolf: GolferLiveGolf | null,
  { toPar = false } = {},
): string | null {
  if (!liveGolf) return null;
  const parts = [
    liveGolf.position,
    toPar && liveGolf.scoreToPar !== null
      ? formatToPar(liveGolf.scoreToPar)
      : null,
    thruOrTeeTime(liveGolf),
  ];
  return parts.filter(Boolean).join(" · ") || null;
}

const GOLF_CHANCES = [
  { field: "makeCutPct", label: "Cut" },
  { field: "winPct", label: "Win" },
  { field: "top5Pct", label: "Top-5" },
  { field: "top10Pct", label: "Top-10" },
  { field: "top20Pct", label: "Top-20" },
] as const;

/** A chance the golf Players view can show: which Live golf field, under which label. */
export type GolfChance = (typeof GOLF_CHANCES)[number];

/** The chances the golf Players view shows, in order; Cut only while a cut is in play. */
export function shownChances(cutInPlay: boolean): readonly GolfChance[] {
  return GOLF_CHANCES.filter(
    (chance) => cutInPlay || chance.field !== "makeCutPct",
  );
}

/** Value is hidden for pre-game players (a zero is not a bust), so it never shows or ranks them. */
export function visibleValue(
  player: Pick<LivePoolPlayer, "gameStatus" | "value">,
): number | null {
  return player.gameStatus === "pre-game" ? null : player.value;
}
