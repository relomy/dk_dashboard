import {
  DASH,
  formatPct,
  formatPctShort,
  formatPoints,
  formatPointsShort,
  formatToPar,
  formatValue,
} from "./format";
import { ownFigure, perThousand, sideOf, startOf } from "./lineupRows";
import { isFinished } from "./lineupRules";
import type { LiveGolfSummary, LivePoolPlayer } from "./liveModel";
import { cardClockText, clockOf } from "./livePlayers";
import { baseSport, slotChip, type SlotChip } from "./playerCard";
import type { PoolFilter, PoolSortKey } from "./livePlayersQuery";
import { shownChances, visibleValue } from "./livePresentation";
import { classifyValueTier, type ValueTier } from "./playerPresentation";
import type { ContestState } from "./types";

// What the phone's Players rows show. A missing figure is null (drawn as a dash), a figure that does
// not exist yet is "" (drawn blank), and zero is a figure like any other.

/** The number a row can lead with. A–Z keeps ownership large. */
export type LeadFigure = Exclude<PoolSortKey, "name">;
export type SmallFigure = Exclude<LeadFigure, "salary">;

export const FIGURE_LABEL: Record<LeadFigure, string> = {
  own: "own %",
  points: "pts",
  value: "val",
  salary: "salary",
};

export function leadFigure(sort: PoolSortKey): LeadFigure {
  return sort === "name" ? "own" : sort;
}

/** The two figures under the large one; none before the contest starts. */
export function smallFigures(
  lead: LeadFigure,
  contestState: ContestState,
): SmallFigure[] {
  if (contestState === "upcoming") return [];
  if (lead === "own") return ["points", "value"];
  if (lead === "points") return ["own", "value"];
  return ["own", "points"];
}

/** The sorts offered, in order: before the start there is only salary and name to sort by. */
export function sortsFor(contestState: ContestState): PoolSortKey[] {
  return contestState === "upcoming"
    ? ["salary", "name"]
    : ["own", "points", "value", "salary", "name"];
}

const allFinal = (pool: LivePoolPlayer[]) =>
  pool.length > 0 && pool.every((player) => player.gameStatus === "final");

/** "Still to play" needs game status and a game left; "On a VIP" needs a started contest. */
export function filtersFor(
  pool: LivePoolPlayer[],
  contestState: ContestState,
): PoolFilter[] {
  const stillToPlay =
    pool.some((player) => player.gameStatus !== null) && !allFinal(pool);
  return [
    "all",
    ...(stillToPlay ? (["still-to-play"] as const) : []),
    ...(contestState === "upcoming" ? [] : (["on-a-vip"] as const)),
  ];
}

/** A player revealed but not started has no points or value yet; golf has no game to start. */
const notStarted = (player: LivePoolPlayer) => player.gameStatus === "pre-game";

function figureOf(
  player: LivePoolPlayer,
  figure: LeadFigure,
): number | null | "" {
  if (figure === "own") return player.ownershipPct;
  if (figure === "salary") return player.salary;
  if (notStarted(player)) return "";
  return figure === "points" ? player.points : visibleValue(player);
}

export function leadText(
  player: LivePoolPlayer,
  lead: LeadFigure,
): string | null {
  const figure = figureOf(player, lead);
  if (figure === null || figure === "") return figure;
  if (lead === "own") return formatPctShort(figure);
  if (lead === "points") return formatPoints(figure);
  if (lead === "value") return formatValue(figure);
  return `$${Math.round(figure).toLocaleString("en-US")}`;
}

export function smallText(
  player: LivePoolPlayer,
  small: SmallFigure,
): string | null {
  const figure = figureOf(player, small);
  if (figure === null || figure === "") return figure;
  if (small === "own") return ownFigure(figure);
  return small === "points" ? formatPointsShort(figure) : formatValue(figure);
}

/** The pool's largest of the leading figure; for points, the highest projection. */
export function barScale(pool: LivePoolPlayer[], lead: LeadFigure): number {
  return Math.max(
    0,
    ...pool.map((player) =>
      lead === "points"
        ? (player.projection ?? player.points ?? 0)
        : Number(figureOf(player, lead) ?? 0),
    ),
  );
}

const share = (figure: number, scale: number) =>
  scale <= 0 ? 0 : Math.min(1, Math.max(0, figure / scale));

/** The row's bar as shares of the scale; `projection` is the fainter bar behind points. */
export function barOf(
  player: LivePoolPlayer,
  lead: LeadFigure,
  scale: number,
): { fill: number; projection: number | null } {
  return {
    fill: share(Number(figureOf(player, lead) ?? 0), scale),
    projection:
      lead === "points" && player.projection !== null
        ? share(player.projection, scale)
        : null,
  };
}

/** The colour tier of a value: by what it was once final, else by the projection's pace. */
export function paceTier(
  player: LivePoolPlayer,
  golf: boolean,
): ValueTier | null {
  if (golf) return null;
  if (player.gameStatus === "final") {
    return player.value === null ? null : classifyValueTier(player.value);
  }
  const pace = perThousand(player.projection, player.salary);
  return pace === null ? null : classifyValueTier(pace);
}

export const isWithdrawnGolfer = (player: LivePoolPlayer) =>
  /^w\/?d$/i.test(player.liveGolf?.position?.trim() ?? "");

/** A final player's name is dimmed while others still play, as is a withdrawn golfer's. */
export function isDimmed(
  player: LivePoolPlayer,
  pool: LivePoolPlayer[],
): boolean {
  if (isWithdrawnGolfer(player)) return true;
  return player.gameStatus === "final" && !allFinal(pool);
}

/** "−9, thru 14", "−6, done today", "−6, tees off 1:45". */
function golfLine(player: LivePoolPlayer): string {
  const golf = player.liveGolf;
  if (!golf) return "No live scoring";
  if (isWithdrawnGolfer(player)) return "Withdrew";
  const parts: string[] = [];
  if (golf.scoreToPar !== null) parts.push(formatToPar(golf.scoreToPar));
  if (golf.thru !== null) {
    parts.push(isFinished(golf.thru) ? "done today" : `thru ${golf.thru}`);
  } else if (golf.teeTime !== null) {
    parts.push(`tees off ${golf.teeTime}`);
  }
  return parts.join(", ");
}

/**
 * The line under a name: the matchup with the clock, "final" or the start time. A Showdown has one
 * game, so its rows carry the team instead, as does a player without a matchup.
 */
export function playerLine(
  player: LivePoolPlayer,
  { golf, showdown }: { golf: boolean; showdown: boolean },
): string {
  if (golf) return golfLine(player);
  const status = player.status === DASH ? null : player.status;
  const sent = player.matchup.trim();
  // The producer copies the game status into `matchup` when it has no matchup to send.
  const matchup =
    sent === DASH || sent.toLowerCase() === status?.trim().toLowerCase()
      ? null
      : sent;
  const game = { matchup, team: player.team, gameInfo: status };
  const side = showdown ? null : sideOf(game);
  const clock = clockOf({
    game_status: status ?? undefined,
    time_remaining_minutes: player.minutesLeft ?? undefined,
  });
  const after =
    player.gameStatus === "final"
      ? clock?.toLowerCase()
      : player.gameStatus === "in-progress"
        ? side && cardClockText(clock)
        : player.gameStatus === "pre-game"
          ? side && startOf(game)?.time.split(" ")[0]
          : null;
  return [side ?? player.team, after].filter(Boolean).join(", ");
}

export interface PlayerFact {
  label: string;
  /** Null when the feed sends no figure. */
  text: string | null;
  tier: ValueTier | null;
}

const fact = (label: string, text: string | null): PlayerFact => ({
  label,
  text,
  tier: null,
});

/** The opened row's figures. A golfer's chances are those the feed has. */
export function playerFacts(
  player: LivePoolPlayer,
  golf: LiveGolfSummary | null,
): PlayerFact[] {
  const salary = fact("Salary", leadText(player, "salary"));
  if (golf) {
    const live = player.liveGolf;
    if (!live || isWithdrawnGolfer(player)) return [salary];
    return [
      salary,
      fact("Today", live.today === null ? null : formatToPar(live.today)),
      ...shownChances(golf.cutInPlay).flatMap(({ field, label }) => {
        const pct = live[field];
        if (pct === null) return [];
        const name = field === "makeCutPct" ? "Make cut" : label;
        return [fact(name.replace("-", " "), formatPct(pct))];
      }),
    ];
  }
  if (player.gameStatus === "final") return [salary];
  const pace = perThousand(player.projection, player.salary);
  return [
    salary,
    fact(
      "Projection",
      player.projection === null ? null : formatPoints(player.projection),
    ),
    {
      label: "Pace per $1k",
      text: pace === null ? null : formatValue(pace),
      tier: paceTier(player, false),
    },
  ];
}

/** The outlined chip for a pool player's position; a combined one ("2B/OF") takes its first hue. */
export function positionChip(sport: string, position: string): SlotChip {
  const base = baseSport(sport);
  return {
    ...slotChip(base, position.split("/")[0] ?? position),
    label: slotChip(base, position).label,
  };
}
