import {
  DASH,
  formatPoints,
  formatPointsShort,
  formatToPar,
  formatValue,
} from "./format";
import { isGolfSport } from "./liveGolf";
import type { GameStatus, LiveLineupPlayer } from "./liveModelTypes";
import { cardClockText } from "./livePlayers";
import { groupLineup } from "./livePresentation";
import { slotChip, type SlotChip } from "./playerCard";
import { classifyValueTier, type ValueTier } from "./playerPresentation";
import type { ContestState } from "./types";

// Everything the unboxed lineup rows show. A missing figure is null (drawn as a dash), a figure that
// does not exist yet is "" (drawn blank), and zero is a figure like any other.

const HOLES = 18;
const CAPTAIN_MULTIPLIER = 1.5;

/** The score at which the points figure reaches its largest; a Showdown uses its base sport's. */
const POINTS_CAPS: Record<string, number> = {
  nfl: 25,
  cfb: 30,
  mlb: 35,
  nba: 60,
};
const GOLF_CAP = 100;
const DEFAULT_CAP = 60;
const KICKOFF_SPORTS = new Set(["nfl", "cfb"]);

export interface RowDetailItem {
  label: string;
  /** Null when the feed sends no figure. */
  text: string | null;
  tier: ValueTier | null;
}

export interface LineupRow {
  /** Follows the player through a re-sort. */
  id: string;
  locked: boolean;
  chip: SlotChip;
  name: string;
  captain: boolean;
  /** Showdown rows carry their team. */
  team: string | null;
  /** The game beside the name, when the group header does not carry it; `short` is for 360px. */
  matchup: { full: string; short: string } | null;
  /** Golf's leaderboard position, which replaces the chip; undefined outside golf. */
  place: string | null | undefined;
  valueIcon: LiveLineupPlayer["valueIcon"];
  fuzzyMatch: NonNullable<LiveLineupPlayer["liveGolf"]>["fuzzyMatch"];
  /** Null is missing; "" is not scored yet. */
  points: string | null;
  /** 0 to 1 of the sport's cap. */
  pointsScale: number;
  /** "" when the row has nothing to say under the name. */
  stat: string;
  own: string | null;
  /** 0 to 100 for the pie; null when ownership is missing. */
  ownPct: number | null;
  value: string | null;
  /** The value's colour tier; null is plain ink. */
  valueTier: ValueTier | null;
  /** Holes played today out of 18; null for a plain divider. */
  holes: number | null;
  /** Shares of the lineup's largest score or projection, 0 to 1; null in golf, which has no bar. */
  bar: { points: number; projection: number } | null;
  /** A withdrawn golfer. */
  dimmed: boolean;
  detail: RowDetailItem[];
  /** The most-points sort key; null sorts last. */
  sortPoints: number | null;
}

export interface LineupRowGroup {
  id: GameStatus;
  title: string;
  summary: string | null;
  /** In lineup order. */
  rows: LineupRow[];
}

export type LineupView =
  | { kind: "waiting"; slots: { key: string; chip: SlotChip }[] }
  | {
      kind: "rows";
      groups: LineupRowGroup[];
      legend: "points" | "projection" | "holes";
    };

interface Context {
  sport: string;
  golf: boolean;
  showdown: boolean;
  cap: number;
  /** The largest score or projection in the lineup. */
  scale: number;
}

function baseSport(sport: string): string {
  return sport
    .trim()
    .toLowerCase()
    .replace(/showdown$/, "");
}

const isCaptain = (player: LiveLineupPlayer) =>
  player.slot.trim().toUpperCase() === "CPT";

function counted(player: LiveLineupPlayer, figure: number | null) {
  return figure === null || !isCaptain(player)
    ? figure
    : figure * CAPTAIN_MULTIPLIER;
}

/** A Captain has no projection, and a golfer none that means anything here. */
function projectionOf(player: LiveLineupPlayer, golf: boolean) {
  return golf || isCaptain(player) ? null : player.projection;
}

function chipOf(player: LiveLineupPlayer, context: Context): SlotChip {
  const slot =
    context.showdown && !isCaptain(player)
      ? (player.position ?? player.slot)
      : player.slot;
  return slot.trim()
    ? slotChip(context.sport, slot)
    : { label: DASH, hue: "none", captain: false };
}

const PRE_GAME = /^(\S+)@(\S+)\s+(\d{1,2}):(\d{2})\s*([AP]M)\s*(.*)$/i;

/** "FSU@MIZZ 07:30PM ET" -> the two teams and "7:30 PM ET". */
function startOf(player: LiveLineupPlayer) {
  const found = PRE_GAME.exec(player.gameInfo?.trim() ?? "");
  if (!found) return null;
  const [, away, home, hour, minute, half, zone] = found;
  return {
    away,
    home,
    time: `${Number(hour)}:${minute} ${half?.toUpperCase()} ${zone}`.trim(),
  };
}

/** The player's game as "AWAY@HOME", from their matchup and team, else the pre-game info. */
function gameOf(player: LiveLineupPlayer): string | null {
  const matchup = player.matchup?.trim() ?? "";
  const side = /^(at|vs\.?)\s+(\S+)$/i.exec(matchup);
  if (side && player.team) {
    return side[1]?.toLowerCase() === "at"
      ? `${player.team}@${side[2]}`
      : `${side[2]}@${player.team}`;
  }
  const both = /^\S+@\S+/.exec(matchup);
  if (both) return both[0];
  const start = startOf(player);
  return start ? `${start.away}@${start.home}` : null;
}

/** The player's side of their game: "at MIZZ", "vs FSU", else the matchup as sent. */
function sideOf(player: LiveLineupPlayer): string | null {
  if (player.matchup) return player.matchup.trim().replace(/^vs\./i, "vs");
  const start = startOf(player);
  if (!start) return null;
  if (player.team === start.away) return `at ${start.home}`;
  if (player.team === start.home) return `vs ${start.away}`;
  return `${start.away}@${start.home}`;
}

const liveClock = (player: LiveLineupPlayer) =>
  player.gameStatus === "in-progress" ? cardClockText(player.clock) : null;

/** The game and clock beside a name; either one alone when the feed sends only that. */
function matchupBeside(player: LiveLineupPlayer): LineupRow["matchup"] {
  const full = sideOf(player);
  const short = full?.replace(/^at\s+/i, "@") ?? null;
  const clock = liveClock(player);
  const join = (side: string | null) =>
    [side, clock].filter(Boolean).join(", ");
  return join(full) ? { full: join(full), short: join(short) } : null;
}

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/** The one game every player in the group is in; null when they differ or one is unknown. */
function sharedGame(players: LiveLineupPlayer[]): string | null {
  const games = new Set(players.map(gameOf));
  const [game] = games;
  return games.size === 1 && game ? game : null;
}

/** "CIN at IND, 19m left", "NYG at PHI", "FSU at MIZZ, 7:30 PM ET". */
function gameSummary(game: string, players: LiveLineupPlayer[]): string {
  const title = game.replace("@", " at ");
  const [first] = players;
  if (!first) return title;
  if (first.gameStatus === "in-progress") {
    const clock = players.map(liveClock).find(Boolean);
    if (!clock) return title;
    return `${title}, ${clock}${/\dm$/.test(clock) ? " left" : ""}`;
  }
  if (first.gameStatus === "final") {
    const reason = first.clock && first.clock !== "Final" ? first.clock : null;
    return reason ? `${title}, ${reason}` : title;
  }
  const time = startOf(first)?.time;
  return time ? `${title}, ${time}` : title;
}

function summaryOf(
  players: LiveLineupPlayer[],
  game: string | null,
  sport: string,
): string {
  const locked = players.filter((player) => player.locked).length;
  if (locked === players.length) {
    return KICKOFF_SPORTS.has(baseSport(sport))
      ? "revealed at kickoff"
      : "revealed as each game starts";
  }
  if (locked > 0) return `${locked} of ${players.length} still hidden`;
  return game ? gameSummary(game, players) : plural(players.length, "player");
}

const isWithdrawn = (player: LiveLineupPlayer) =>
  /^w\/?d$/i.test(player.liveGolf?.position?.trim() ?? "");

const isFinished = (thru: string) => /^(f|18)$/i.test(thru.trim());

function golfStat(player: LiveLineupPlayer): string {
  const golf = player.liveGolf;
  if (!golf) return "No live scoring";
  if (isWithdrawn(player)) return "Withdrew";
  const parts: string[] = [];
  if (golf.scoreToPar !== null) parts.push(formatToPar(golf.scoreToPar));
  if (golf.thru !== null) {
    if (golf.today !== null) parts.push(`today ${formatToPar(golf.today)}`);
    parts.push(isFinished(golf.thru) ? "finished" : `thru ${golf.thru}`);
  } else if (golf.teeTime !== null) {
    parts.push(`tees off ${golf.teeTime}`);
  }
  return parts.join(", ");
}

function holesPlayed(player: LiveLineupPlayer): number | null {
  const golf = player.liveGolf;
  if (!golf || isWithdrawn(player)) return null;
  if (golf.thru === null) return 0;
  if (isFinished(golf.thru)) return HOLES;
  const holes = Number.parseInt(golf.thru, 10);
  return Number.isFinite(holes) ? Math.min(HOLES, Math.max(0, holes)) : 0;
}

function statOf(
  player: LiveLineupPlayer,
  context: Context,
  shared: boolean,
): string {
  if (context.golf) return golfStat(player);
  if (player.gameStatus === "pre-game") {
    if (shared) return "";
    return [sideOf(player), startOf(player)?.time].filter(Boolean).join(", ");
  }
  if (player.stats) return player.stats;
  if (player.points === null) return "No score in the feed";
  if (player.points !== 0) return "Stats not in the feed";
  return player.gameStatus === "final" ? "No stats" : "No stats yet";
}

/** Points per $1,000 of salary; null without both. */
function perThousand(points: number | null, salary: number | null) {
  return points === null || salary === null || salary <= 0
    ? null
    : points / (salary / 1000);
}

/** While the game is on, value is coloured by pace; once final, by what it was. */
function valueTierOf(
  player: LiveLineupPlayer,
  context: Context,
): ValueTier | null {
  if (context.golf) return null;
  if (player.gameStatus === "final") {
    return player.value === null ? null : classifyValueTier(player.value);
  }
  const pace = perThousand(projectionOf(player, context.golf), player.salary);
  return pace === null ? null : classifyValueTier(pace);
}

const money = (value: number | null) =>
  value === null ? null : `$${Math.round(value).toLocaleString("en-US")}`;

function chance(pct: number | null): string | null {
  if (pct === null) return null;
  if (pct > 0 && pct < 0.1) return "<0.1%";
  return `${pct >= 99.95 ? "100" : pct.toFixed(1)}%`;
}

function plain(label: string, text: string | null): RowDetailItem {
  return { label, text, tier: null };
}

function rate(label: string, figure: number | null): RowDetailItem {
  return {
    label,
    text: figure === null ? null : formatValue(figure),
    tier: figure === null ? null : classifyValueTier(figure),
  };
}

function detailOf(player: LiveLineupPlayer, context: Context): RowDetailItem[] {
  const salary = plain("Salary", money(player.salary));
  if (context.golf) {
    const golf = player.liveGolf;
    if (!golf || isWithdrawn(player)) return [salary];
    return [
      salary,
      plain("To win", chance(golf.winPct)),
      plain("Top 20", chance(golf.top20Pct)),
      plain("Make cut", chance(golf.makeCutPct)),
    ];
  }
  if (isCaptain(player)) {
    const base = player.points === null ? null : formatPoints(player.points);
    // The pool's value, so the figure agrees with the row's whatever price the lineup row carries.
    // Coloured as the row's value is: plain while the game is on, its tier once final.
    const perK = {
      ...rate("Per $1k", player.value),
      tier: valueTierOf(player, context),
    };
    return [salary, plain("Before ×1.5", base), perK];
  }
  if (player.gameStatus === "final") {
    return [salary, rate("Per $1k", perThousand(player.points, player.salary))];
  }
  const projection = player.projection;
  return [
    salary,
    plain("Projection", projection === null ? null : formatPoints(projection)),
    rate("Pace per $1k", perThousand(projection, player.salary)),
  ];
}

function rowOf(
  player: LiveLineupPlayer,
  context: Context,
  shared: boolean,
): LineupRow {
  const preGame = !context.golf && player.gameStatus === "pre-game";
  const points = counted(player, player.points);
  const own = player.ownershipPct;
  const share = (figure: number | null) =>
    figure === null || context.scale <= 0
      ? 0
      : Math.max(0, figure) / context.scale;
  const beside =
    !player.locked && !context.golf && !preGame && !shared
      ? matchupBeside(player)
      : null;
  return {
    id: player.locked ? player.key : (player.playerKey ?? player.name),
    locked: player.locked,
    chip: chipOf(player, context),
    name: player.locked ? "Locked" : player.name,
    captain: isCaptain(player),
    team: context.showdown ? player.team : null,
    matchup: beside,
    place: context.golf ? (player.liveGolf?.position ?? null) : undefined,
    valueIcon: player.valueIcon,
    fuzzyMatch: player.liveGolf?.fuzzyMatch ?? null,
    points: preGame ? "" : points === null ? null : formatPoints(points),
    pointsScale: Math.min(1, Math.max(0, (points ?? 0) / context.cap)),
    stat: statOf(player, context, shared),
    own: own === null ? null : own >= 99.95 ? "100" : formatPointsShort(own),
    ownPct: own,
    value: preGame
      ? ""
      : player.value === null
        ? null
        : formatValue(player.value),
    valueTier: preGame ? null : valueTierOf(player, context),
    holes: context.golf ? holesPlayed(player) : null,
    bar: context.golf
      ? null
      : {
          points: preGame ? 0 : share(points),
          projection: share(projectionOf(player, context.golf)),
        },
    dimmed: context.golf && isWithdrawn(player),
    detail: detailOf(player, context),
    sortPoints: preGame ? null : points,
  };
}

/** "2 on the course, 1 to tee off"; the player count when nobody is either. */
function golfSummary(players: LiveLineupPlayer[]): string {
  const playing = players.map((player) =>
    isWithdrawn(player) ? null : player.liveGolf,
  );
  const out = playing.filter(
    (golf) => golf?.thru != null && !isFinished(golf.thru),
  ).length;
  const waiting = playing.filter(
    (golf) => golf && golf.thru === null && golf.teeTime !== null,
  ).length;
  const parts: string[] = [];
  if (out) parts.push(`${out} on the course`);
  if (waiting) parts.push(`${waiting} to tee off`);
  return parts.join(", ") || plural(players.length, "player");
}

function golfGroups(
  players: LiveLineupPlayer[],
  context: Context,
): LineupRowGroup[] {
  // Golf's game info is the tournament name; a status word there is no title.
  const title = players.find(
    (player) => player.gameInfo && player.gameStatus === null,
  )?.gameInfo;
  return [
    {
      id: "in-progress",
      title: title ?? "Lineup",
      summary: golfSummary(players),
      rows: players.map((player) => rowOf(player, context, false)),
    },
  ];
}

function gameGroups(
  players: LiveLineupPlayer[],
  context: Context,
): LineupRowGroup[] {
  return groupLineup(players).map((group) => {
    const game = sharedGame(group.players);
    return {
      id: group.gameStatus,
      title: group.label,
      summary: summaryOf(group.players, game, context.sport),
      rows: group.players.map((player) =>
        rowOf(player, context, game !== null),
      ),
    };
  });
}

/** A lineup as the rows view draws it. */
export function lineupView(
  players: LiveLineupPlayer[],
  { sport, contestState }: { sport: string; contestState: ContestState },
): LineupView {
  const golf = isGolfSport(sport);
  const showdown =
    !golf && (/showdown$/i.test(sport) || players.some(isCaptain));
  const context: Context = {
    sport: baseSport(sport),
    golf,
    showdown,
    cap: golf ? GOLF_CAP : (POINTS_CAPS[baseSport(sport)] ?? DEFAULT_CAP),
    scale: Math.max(
      0,
      ...players.flatMap((player) => [
        counted(player, player.points) ?? 0,
        projectionOf(player, golf) ?? 0,
      ]),
    ),
  };
  if (contestState === "upcoming" && players.every((player) => player.locked)) {
    return {
      kind: "waiting",
      slots: players.map((player) => ({
        key: player.key,
        chip: chipOf(player, context),
      })),
    };
  }
  const projected = players.some(
    (player) =>
      player.gameStatus !== "final" && projectionOf(player, golf) !== null,
  );
  return {
    kind: "rows",
    groups: golf ? golfGroups(players, context) : gameGroups(players, context),
    legend: golf ? "holes" : projected ? "projection" : "points",
  };
}
