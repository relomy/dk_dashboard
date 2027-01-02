import { DASH } from "./format";
import type { GolferLiveGolf } from "./liveGolfTypes";
import { isRelevantPlayerRow } from "./playerPresentation";
import type { Player, ValueIcon } from "./types";

/** One player-pool row as shown on both Live and Sport, read from the v3 player fields. */
export interface PlayerPoolRow {
  key: string;
  name: string;
  team: string;
  position: string;
  matchup: string;
  salary: number;
  ownershipPct: number | null;
  /** The Captain share of `ownershipPct`; null when the feed sends none. */
  captainOwnershipPct: number | null;
  /** Actual fantasy points (v3 `fantasy_points`). */
  points: number | null;
  value: number | null;
  /** The real-time projection (`rt_projection`). */
  projection: number | null;
  /** Minutes left in the player's game; null when the feed sends none. */
  minutesLeft: number | null;
  status: string;
  /** DraftKings' hot/cold marker; null when the feed sends none (no dashboard-side thresholds). */
  valueIcon: ValueIcon | null;
  /** Null when the row has no Live golf, as on every non-golf sport. */
  liveGolf: GolferLiveGolf | null;
}

function firstNonBlank(
  ...values: Array<string | undefined>
): string | undefined {
  return values.find((v) => typeof v === "string" && v.trim());
}

function joinRosterPositions(values?: string[]): string | undefined {
  if (!Array.isArray(values)) return undefined;
  const joined = values.filter(Boolean).join("/");
  return joined.trim() ? joined : undefined;
}

/** `fire` or `ice` as the feed sends it; anything else (absent, null, unknown) is no marker. */
export function readValueIcon(value: unknown): ValueIcon | null {
  return value === "fire" || value === "ice" ? value : null;
}

/** A feed value as a finite number; anything else (absent, null, NaN, a string) is null. */
export function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

/** A pool player's Live golf; null when the row has none. */
export function liveGolfOf(player: Player | undefined): GolferLiveGolf | null {
  const golf = player?.live_golf;
  if (!golf) return null;
  // Read on every row: the unread-path check must count it as read when no match is fuzzy.
  const dgName = textOrNull(golf.dg_name);
  return {
    position: textOrNull(golf.position),
    scoreToPar: numberOrNull(golf.score_to_par),
    today: numberOrNull(golf.today),
    thru: textOrNull(golf.thru),
    teeTime: textOrNull(golf.tee_time),
    makeCutPct: numberOrNull(golf.make_cut_pct),
    winPct: numberOrNull(golf.win_pct),
    top5Pct: numberOrNull(golf.top5_pct),
    top10Pct: numberOrNull(golf.top10_pct),
    top20Pct: numberOrNull(golf.top20_pct),
    fuzzyMatch: golf.matched_by === "fuzzy" ? { dgName } : null,
  };
}

function toRow(player: Player, index: number): PlayerPoolRow {
  const position =
    firstNonBlank(
      player.position,
      joinRosterPositions(player.roster_positions),
    ) ?? DASH;
  const key =
    player.player_key ||
    `${player.name}|${player.team}|${player.salary}|${position}`.trim() ||
    `player-${index}`;
  return {
    key,
    name: player.name,
    team: player.team,
    position,
    matchup: player.matchup || DASH,
    salary: player.salary,
    ownershipPct: numberOrNull(player.ownership_pct),
    captainOwnershipPct: numberOrNull(player.captain_ownership_pct),
    points: numberOrNull(player.fantasy_points),
    value: numberOrNull(player.value),
    projection: numberOrNull(player.rt_projection),
    minutesLeft: numberOrNull(player.time_remaining_minutes),
    status: player.game_status ?? DASH,
    valueIcon: readValueIcon(player.value_icon),
    liveGolf: liveGolfOf(player),
  };
}

function sortScore(row: PlayerPoolRow): number {
  return row.ownershipPct ?? row.points ?? Number.NEGATIVE_INFINITY;
}

/** Keep rows whose player name contains the search text (case-insensitive); blank keeps all. */
export function searchPlayerPool(
  rows: PlayerPoolRow[],
  search: string,
): PlayerPoolRow[] {
  const needle = search.trim().toLowerCase();
  return needle
    ? rows.filter((row) => row.name.toLowerCase().includes(needle))
    : rows;
}

/** Search, drop irrelevant rows, and order by ownership then points. Shared by Live and Sport. */
export function buildPlayerPool(
  players: Player[],
  search: string,
): PlayerPoolRow[] {
  return searchPlayerPool(players.map(toRow), search)
    .filter((row) =>
      isRelevantPlayerRow({
        ownershipPct: row.ownershipPct,
        points: row.points,
        value: row.value,
      }),
    )
    .sort((a, b) => sortScore(b) - sortScore(a));
}
