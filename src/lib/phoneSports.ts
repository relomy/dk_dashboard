/**
 * What the phone's top bar and sport sheet say about each sport: its readable name, game line, data
 * warning, VIPs cashing, cash line and how much of the slate has been played.
 */
import { normalizeContestState } from "./contestDisplay";
import { startPhrase } from "./dayWords";
import { formatPoints } from "./format";
import type { LiveSnapshot, LiveSport } from "./interpretedSnapshot";
import {
  buildGames,
  ownClock,
  playersOf,
  startText,
  type LiveGame,
} from "./liveGames";
import { upcomingOf, upcomingSports, type UpcomingContest } from "./liveDay";
import { minutesLabel } from "./livePlayers";
import type { GameStatus } from "./liveModelTypes";
import { resolvePrimaryContest, type LiveModel } from "./liveModel";
import { baseSport } from "./playerCard";
import { numberOrNull } from "./playerPool";
import { sportLabel } from "./recentStandings";
import { describeFreshness, isSnapshotOld } from "./snapshotStatus";
import type { ContestState, SportStatus } from "./types";

/** In the order the sheet lists them. */
export const SPORT_PHASES = ["live", "upcoming", "finished", "other"] as const;
export type SportPhase = (typeof SPORT_PHASES)[number];

/** One game of the slate on the progress line. `played` is 0 to 1; null is a live game with no clock. */
export interface ProgressSegment {
  id: string;
  played: number | null;
}

export interface PhoneSport {
  key: string;
  label: string;
  phase: SportPhase;
  /** The game line, without the data warning; null when there is nothing to say. */
  line: string | null;
  /** Stale or failed data, in words. */
  warning: "Stale data" | "Data error" | null;
  /** The sport's upcoming contest, beside what `line` says of the one in `sports`; null without one. */
  next: string | null;
  /** A game is on: the live dot. */
  live: boolean;
  /** "1 of 4 cashing"; null without VIPs or a cash line, and before the start. */
  cashing: string | null;
  cashLine: string | null;
  /** Empty when there is no progress line. */
  progress: ProgressSegment[];
}

/** Regulation minutes of the sports whose game clock the producer sends. */
const REGULATION_MINUTES: Record<string, number> = {
  nfl: 60,
  cfb: 60,
  nba: 48,
  nhl: 60,
  soc: 90,
};

const WARNINGS: Record<SportStatus, PhoneSport["warning"]> = {
  ok: null,
  stale: "Stale data",
  error: "Data error",
};

/** "NFLSHOWDOWN" reads "NFL Showdown", "nflafternoon" "NFL Afternoon" and "golf" "Golf". */
export function phoneSportLabel(key: string): string {
  const upper = key.toUpperCase();
  if (upper === "GOLF") return "Golf";
  const variant = /^(.+?)(AFTERNOON|WEEKEND)$/.exec(upper);
  if (!variant?.[1] || !variant[2]) return sportLabel(upper);
  return `${variant[1]} ${variant[2].charAt(0)}${variant[2].slice(1).toLowerCase()}`;
}

/**
 * Minutes left in a live game, by its own clock, else where its players agree; either way no longer than
 * regulation.
 */
function agreedMinutes(
  sport: LiveSport,
  game: LiveGame,
  regulation: number,
): number | null {
  if (game.minutesLeft === null) return null;
  const raw = sport.games?.find((g) => String(g.competition_id) === game.id);
  if (!raw) return null;
  const own = ownClock(raw);
  if (own !== null) return own <= regulation ? own : null;
  const minutes = playersOf(raw, sport.players).flatMap((player) => {
    const left = numberOrNull(player.time_remaining_minutes);
    return left === null || /^final$/i.test(String(player.game_status))
      ? []
      : [left];
  });
  const [first] = minutes;
  return first !== undefined &&
    first <= regulation &&
    minutes.every((left) => left === first)
    ? first
    : null;
}

/** Where a game sits on the progress line: finished, live, unknown, then to come. */
const PLAYED_ORDER: Record<GameStatus | "unknown", number> = {
  final: 0,
  "in-progress": 1,
  unknown: 2,
  "pre-game": 3,
};

/**
 * One segment per game not called off, empty unless it is finished or live. A slate of one game shows
 * only when its share is known. Nothing until a game is live or finished.
 */
function progressOf(
  key: string,
  sport: LiveSport,
  games: LiveGame[],
): ProgressSegment[] {
  const regulation =
    REGULATION_MINUTES[baseSport(key).replace(/(afternoon|weekend)$/, "")];
  const slate = games
    .filter((game) => !game.calledOff)
    .sort(
      (a, b) =>
        PLAYED_ORDER[a.status ?? "unknown"] -
        PLAYED_ORDER[b.status ?? "unknown"],
    );
  if (
    !slate.some(({ status }) => status === "final" || status === "in-progress")
  ) {
    return [];
  }
  const segments = slate.map((game): ProgressSegment => {
    if (game.status !== "in-progress") {
      return { id: game.id, played: game.status === "final" ? 1 : 0 };
    }
    const left =
      regulation === undefined ? null : agreedMinutes(sport, game, regulation);
    return {
      id: game.id,
      played:
        left === null || regulation === undefined
          ? null
          : 1 - left / regulation,
    };
  });
  return games.length === 1 && segments[0]?.played === null ? [] : segments;
}

const counted = (count: number, what: string) =>
  `${count} ${count === 1 ? "game" : "games"} ${what}`;

/** The game line and live dot of a running contest. Stale data drops the clock. */
function runningLine(
  games: LiveGame[],
  stale: boolean,
): { line: string; live: boolean } {
  if (games.length === 0) return { line: "Live", live: true };
  const on = games.filter((game) => game.status === "in-progress");
  const [first] = on;
  if (!first) {
    const toCome = games.filter((game) => game.status === "pre-game").length;
    return {
      line: toCome > 0 ? counted(toCome, "to come") : "In progress",
      live: false,
    };
  }
  if (games.length > 1) return { line: counted(on.length, "live"), live: true };
  const matchup = `${first.away} at ${first.home}`;
  if (stale) return { line: matchup, live: true };
  const clock =
    first.minutesLeft === null
      ? "live"
      : `${minutesLabel(first.minutesLeft)} left`;
  return { line: `${matchup}, ${clock}`, live: true };
}

const PHASE_OF: Partial<Record<ContestState, SportPhase>> = {
  live: "live",
  upcoming: "upcoming",
  completed: "finished",
};

/** The game line of a contest that is not running. */
function restingLine(
  state: ContestState,
  startTime: string | null,
  completedAt: string | null,
  snapshotAt: string,
): string | null {
  switch (state) {
    case "completed": {
      const at = completedAt ? startText(completedAt, snapshotAt) : null;
      return at ? `Finished ${at}` : "Finished";
    }
    case "upcoming": {
      const at = startTime ? startText(startTime, snapshotAt) : null;
      return at ? `Starts ${at}` : "Not started";
    }
    case "cancelled":
      return "Cancelled";
    default:
      return null;
  }
}

function standingsOf(
  model: LiveModel | null,
  phase: SportPhase,
): Pick<PhoneSport, "cashing" | "cashLine"> {
  const points = model?.cashLine.points ?? null;
  const settled = phase === "live" || phase === "finished";
  if (!model || points === null || !settled) {
    return { cashing: null, cashLine: null };
  }
  const word = phase === "finished" ? "cashed" : "cashing";
  const count = model.vips.filter((vip) => vip.cashing).length;
  return {
    cashing:
      model.vips.length > 0 ? `${count} of ${model.vips.length} ${word}` : null,
    cashLine: `cash ${formatPoints(points)}`,
  };
}

/** "Starts today 3:00 PM", or the wait for first scores once that has passed. */
function upcomingLine(entry: UpcomingContest, now: number): string {
  return Date.parse(entry.start_time) > now
    ? `Starts ${startPhrase(entry.start_time, now)}`
    : "Waiting for first scores";
}

/** The upcoming contest beside a sport's own game line. */
function nextLine(entry: UpcomingContest, now: number): string {
  return Date.parse(entry.start_time) > now
    ? `Next: ${startPhrase(entry.start_time, now)}`
    : "Next: waiting for first scores";
}

/** A sport the snapshot has only as an upcoming contest. */
function awaitedSport(
  key: string,
  entry: UpcomingContest,
  now: number,
  stale: boolean,
): PhoneSport {
  return {
    key,
    label: phoneSportLabel(key),
    phase: "upcoming",
    line: upcomingLine(entry, now),
    next: null,
    warning: stale ? "Stale data" : null,
    live: false,
    cashing: null,
    cashLine: null,
    progress: [],
  };
}

function phoneSport(
  key: string,
  sport: LiveSport,
  status: SportStatus,
  snapshotAt: string,
  model: LiveModel | null,
  next: UpcomingContest | null,
  now: number,
): PhoneSport {
  const configured = sport.primary_contest;
  const contest = configured
    ? resolvePrimaryContest(sport.contests, configured)
    : null;
  const state = contest ? normalizeContestState(contest.state) : "unknown";
  const phase = PHASE_OF[state] ?? "other";
  const warning = WARNINGS[status];
  const games = buildGames(sport);
  const running =
    state === "live" ? runningLine(games, warning !== null) : null;
  return {
    key,
    label: phoneSportLabel(key),
    phase,
    line:
      running?.line ??
      (contest
        ? restingLine(
            state,
            contest.start_time || null,
            contest.completed_at || null,
            snapshotAt,
          )
        : null),
    next: next ? nextLine(next, now) : null,
    warning,
    live: running?.live ?? false,
    ...standingsOf(model, phase),
    progress: running && !warning ? progressOf(key, sport, games) : [],
  };
}

/** Every sport of the snapshot, its upcoming ones included, in the sheet's order: live, upcoming, finished, then the rest. */
export function buildPhoneSports(
  snapshot: LiveSnapshot,
  now: number,
  modelFor: (sport: string) => LiveModel | null,
): PhoneSport[] {
  const statuses = describeFreshness(snapshot, now).sports;
  const present = Object.entries(snapshot.sports).map(([key, sport]) =>
    phoneSport(
      key,
      sport,
      statuses[key] ?? "ok",
      snapshot.snapshot_at,
      modelFor(key),
      upcomingOf(snapshot, key, now),
      now,
    ),
  );
  const awaited = upcomingSports(snapshot, now).flatMap((key) => {
    const entry = upcomingOf(snapshot, key, now);
    return entry && !snapshot.sports[key]
      ? [
          awaitedSport(
            key,
            entry,
            now,
            isSnapshotOld(snapshot.snapshot_at, now),
          ),
        ]
      : [];
  });
  return [...present, ...awaited].sort(
    (a, b) => SPORT_PHASES.indexOf(a.phase) - SPORT_PHASES.indexOf(b.phase),
  );
}
