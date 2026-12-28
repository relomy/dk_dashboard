import type { LiveSport } from "./interpretedSnapshot";
import type { GameStatus } from "./liveModelTypes";
import { classifyGameStatus, minutesLabel } from "./livePlayers";
import { numberOrNull } from "./playerPool";
import type { Game } from "./types";

// The slate's games, from the sport payload's `games[]`.

/** One game in the slate. */
export interface LiveGame {
  /** DraftKings' competition ID, as text: the key two games between the same teams stay apart by. */
  id: string;
  away: string;
  home: string;
  /** The producer's state; for its `unknown`, what the game's players agree on, else null. */
  status: GameStatus | null;
  startTime: string;
  /**
   * The minutes left to show for a live game: its own clock, else its players'. Null with neither, and
   * at 0, which may be the end of a period or overtime about to start.
   */
  minutesLeft: number | null;
  /** Its players say it was postponed or cancelled, and the producer does not say it is on or over. */
  calledOff: boolean;
}

const STATUS_OF: Record<Game["state"], GameStatus | null> = {
  upcoming: "pre-game",
  live: "in-progress",
  final: "final",
  unknown: null,
};

/** Live first, then upcoming, unknown and final. */
const order = (status: GameStatus | null) => {
  if (status === "in-progress") return 0;
  if (status === "pre-game") return 1;
  return status === null ? 2 : 3;
};

/** Whether a player's team plays in the game. Players carry no competition ID, so the team is the join. */
export const playsIn = (team: string, game: LiveGame) =>
  team === game.away || team === game.home;

const pairOf = (game: Game) => [game.away, game.home].sort().join(" ");

export const playersOf = (game: Game, players: LiveSport["players"]) =>
  players.filter(
    (player) => player.team === game.away || player.team === game.home,
  );

const CALLED_OFF = /^(postponed|cancell?ed)$/i;

/** What a player's game status says of their game; a game moved or called off says nothing. */
function saidBy(raw: unknown): GameStatus | null {
  if (typeof raw !== "string" || CALLED_OFF.test(raw.trim())) return null;
  return classifyGameStatus(raw);
}

/** The game statuses its players carry. */
const statusesOf = (game: Game, players: LiveSport["players"]) =>
  playersOf(game, players).flatMap((player) =>
    typeof player.game_status === "string" && player.game_status.trim()
      ? [player.game_status.trim()]
      : [],
  );

/**
 * The status the game's players agree on, for a game whose state is `unknown`: null when they disagree,
 * when any says nothing usable, or when none carries a status.
 */
function statusFromPlayers(
  game: Game,
  players: LiveSport["players"],
): GameStatus | null {
  const said = statusesOf(game, players).map(saidBy);
  return said.every((status) => status === said[0]) ? (said[0] ?? null) : null;
}

function minutesLeftIn(game: Game, players: LiveSport["players"]) {
  const minutes = playersOf(game, players).flatMap((player) => {
    if (classifyGameStatus(player.game_status) === "final") return [];
    const left = numberOrNull(player.time_remaining_minutes);
    return left === null ? [] : [left];
  });
  return minutes.length === 0 ? null : Math.max(...minutes);
}

/** The game's own clock, sent only for some sports; a game the producer does not call live has none. */
export const ownClock = (game: Game) =>
  game.state === "live" ? numberOrNull(game.time_remaining_minutes) : null;

/** The model of stale data, on which no game shows a clock. */
export const withoutClocks = <M extends { games: LiveGame[] }>(model: M) => ({
  ...model,
  stale: true,
  games: model.games.map((game) => ({ ...game, minutesLeft: null })),
});

/** Minutes left in a live game: null without a clock, and at 0. */
function minutesShown(
  game: Game,
  players: LiveSport["players"],
  shared: boolean,
) {
  const minutes =
    ownClock(game) ?? (shared ? null : minutesLeftIn(game, players));
  return minutes === null || minutes <= 0 ? null : minutes;
}

/**
 * The games in the order the strip lists them; within a status, the producer's (start time) order.
 * When two games share their teams, neither takes its players' minutes: they could belong to the other.
 */
export function buildGames(sport: LiveSport): LiveGame[] {
  const games = sport.games ?? [];
  const pairs = games.map(pairOf);
  return games
    .map((game, index) => {
      const shared = pairs.filter((pair) => pair === pairs[index]).length > 1;
      // A known state always wins. Between two games of the same teams, a player could be in either.
      const status =
        STATUS_OF[game.state] ??
        (shared ? null : statusFromPlayers(game, sport.players));
      const said = shared ? [] : statusesOf(game, sport.players);
      return {
        calledOff:
          status !== "in-progress" &&
          status !== "final" &&
          said.length > 0 &&
          said.every((raw) => CALLED_OFF.test(raw)),
        id: String(game.competition_id),
        away: game.away,
        home: game.home,
        status,
        startTime: game.start_time,
        minutesLeft:
          status === "in-progress"
            ? minutesShown(game, sport.players, shared)
            : null,
      };
    })
    .sort((a, b) => order(a.status) - order(b.status));
}

/** "8:15 PM" on the snapshot's local day, else "Mon 8:15 PM". */
export function startText(
  startTime: string,
  snapshotAt: string,
): string | null {
  const start = new Date(startTime);
  if (Number.isNaN(start.getTime())) return null;
  const sameDay = start.toDateString() === new Date(snapshotAt).toDateString();
  const time = start.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return sameDay
    ? time
    : `${start.toLocaleDateString("en-US", { weekday: "short" })} ${time}`;
}

/** What a game shows under or beside its matchup; null when its status is unknown. */
export function gameStatusText(
  game: LiveGame,
  snapshotAt: string,
): string | null {
  if (game.status === "final") return "Final";
  if (game.status === "pre-game") return startText(game.startTime, snapshotAt);
  if (game.status === null) return null;
  return game.minutesLeft === null
    ? "Live"
    : `${minutesLabel(game.minutesLeft)} left`;
}
