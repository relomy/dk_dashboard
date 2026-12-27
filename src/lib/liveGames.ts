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
  /** Null when the producer says `unknown`. */
  status: GameStatus | null;
  startTime: string;
  /** A live game's minutes left, where one of its players carries them; else null. */
  minutesLeft: number | null;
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

function minutesLeftIn(game: Game, players: LiveSport["players"]) {
  const minutes = players.flatMap((player) => {
    if (player.team !== game.away && player.team !== game.home) return [];
    if (classifyGameStatus(player.game_status) === "final") return [];
    const left = numberOrNull(player.time_remaining_minutes);
    return left === null ? [] : [left];
  });
  return minutes.length === 0 ? null : Math.max(...minutes);
}

/**
 * The games in the order the strip lists them; within a status, the producer's (start time) order.
 * When two games share their teams, neither gets minutes left: a player's could belong to the other.
 */
export function buildGames(sport: LiveSport): LiveGame[] {
  const games = sport.games ?? [];
  const pairs = games.map(pairOf);
  return games
    .map((game, index) => {
      const shared = pairs.filter((pair) => pair === pairs[index]).length > 1;
      return {
        id: String(game.competition_id),
        away: game.away,
        home: game.home,
        status: STATUS_OF[game.state],
        startTime: game.start_time,
        minutesLeft:
          game.state === "live" && !shared
            ? minutesLeftIn(game, sport.players)
            : null,
      };
    })
    .sort((a, b) => order(a.status) - order(b.status));
}

/** "8:15 PM" on the snapshot's local day, else "Mon 8:15 PM". */
function startText(startTime: string, snapshotAt: string): string | null {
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
