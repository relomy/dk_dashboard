import { DASH, formatPct } from "./format";
import { isRelevantPlayerRow } from "./playerPresentation";
import type { Player, ValueIcon } from "./types";

/** A golfer's leaderboard standing and chances from Live golf; a field DataGolf did not send is null. */
export interface LiveGolfStanding {
  /** As sent: "3", "T63", "WD". */
  position: string | null;
  scoreToPar: number | null;
  /** Holes completed, as sent: "F", "9". */
  thru: string | null;
  /** Sent only for a golfer who has not started, never with `thru`. */
  teeTime: string | null;
  /** Chances in percentage points: 62.5 means 62.5%. Make-cut is sent only while a cut is in play. */
  makeCutPct: number | null;
  winPct: number | null;
  top10Pct: number | null;
  /** Set when the Golfer match is fuzzy, so a guess; null for an exact match or a correction. */
  fuzzyMatch: { dgName: string | null } | null;
}

/** One player-pool row as shown on both Live and Sport, read from the v3 player fields. */
export interface PlayerPoolRow {
  key: string;
  name: string;
  team: string;
  position: string;
  matchup: string;
  salary: number;
  ownershipPct: number | null;
  /** Actual fantasy points (v3 `fantasy_points`). */
  points: number | null;
  value: number | null;
  status: string;
  /** DraftKings' hot/cold marker; null when the feed sends none (no dashboard-side thresholds). */
  valueIcon: ValueIcon | null;
  /** Null when the row has no Live golf, as on every non-golf sport. */
  standing: LiveGolfStanding | null;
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

/** A pool player's leaderboard standing; null when the row has no Live golf. */
export function standingOf(
  player: Player | undefined,
): LiveGolfStanding | null {
  const golf = player?.live_golf;
  if (!golf) return null;
  // Read on every row: the unread-path check must count it as read when no match is fuzzy.
  const dgName = textOrNull(golf.dg_name);
  return {
    position: textOrNull(golf.position),
    scoreToPar: numberOrNull(golf.score_to_par),
    thru: textOrNull(golf.thru),
    teeTime: textOrNull(golf.tee_time),
    makeCutPct: numberOrNull(golf.make_cut_pct),
    winPct: numberOrNull(golf.win_pct),
    top10Pct: numberOrNull(golf.top10_pct),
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
    points: numberOrNull(player.fantasy_points),
    value: numberOrNull(player.value),
    status: player.game_status ?? DASH,
    valueIcon: readValueIcon(player.value_icon),
    standing: standingOf(player),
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

export function formatOwnership(value: number | null): string {
  return formatPct(value);
}
