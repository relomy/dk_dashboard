import {
  countedPoints,
  isSamePlayer,
  type GameStatus,
  type GolferLiveGolf,
  type LiveLineupPlayer,
  type LivePoolPlayer,
  type LiveSwingPlayer,
  type LiveTrainCloseness,
} from "./liveModel";
import { formatToPar } from "./format";

// How the Live views label and show what the view model holds: train closeness, lineup
// ownership and coverage, lineup groups, HAVE/FADE and hidden values.

/** "identical" when every slot is shared, else "share N of M"; null when the producer gave no `min_shared_slots`. */
export function trainClosenessLabel(
  closeness: LiveTrainCloseness | null,
): string | null {
  if (!closeness) return null;
  return closeness.identical
    ? "identical"
    : `share ${closeness.minShared} of ${closeness.slotCount}`;
}

/** The slots whose ownership the summed lineup ownership covers: not locked ones, nor players without it. */
function ownershipCovers(player: Pick<LiveLineupPlayer, "ownershipPct">) {
  return player.ownershipPct !== null;
}

/**
 * Average per-player ownership of a lineup: summed ownership over the slots whose ownership is known,
 * which is what the producer sums. Null without a sum or a known slot.
 */
export function averageLineupOwnership(
  lineupOwnershipPct: number | null,
  players: ReadonlyArray<Pick<LiveLineupPlayer, "ownershipPct">>,
): number | null {
  const known = players.filter(ownershipCovers).length;
  if (lineupOwnershipPct === null || known === 0) return null;
  return lineupOwnershipPct / known;
}

export type LineupOwnershipHint = "chalky" | "balanced" | "contrarian";

/**
 * How chalky a lineup is, from its average ownership (the prototype's thresholds): 50% a player or more
 * is chalky, 20% or less is contrarian. Null without an average.
 */
export function lineupOwnershipHint(
  lineupOwnershipPct: number | null,
  players: ReadonlyArray<Pick<LiveLineupPlayer, "ownershipPct">>,
): LineupOwnershipHint | null {
  const average = averageLineupOwnership(lineupOwnershipPct, players);
  if (average === null) return null;
  if (average >= 50) return "chalky";
  if (average <= 20) return "contrarian";
  return "balanced";
}

/** "7 of 9 players" for a figure of a lineup with a locked slot; null when nothing is locked. */
function coverageLabel(
  players: LiveLineupPlayer[],
  covers: (player: LiveLineupPlayer) => boolean,
): string | null {
  if (!players.some((player) => player.locked)) return null;
  return `${players.filter(covers).length} of ${players.length} players`;
}

export function ownershipCoverageLabel(
  players: LiveLineupPlayer[],
): string | null {
  return coverageLabel(players, ownershipCovers);
}

export function projectionCoverageLabel(
  players: LiveLineupPlayer[],
): string | null {
  return coverageLabel(players, (player) => countedPoints(player) !== null);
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
