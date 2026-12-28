import { playsIn, type LiveGame } from "./liveGames";
import type { LivePoolPlayer } from "./liveModelTypes";
import { queryPool, type PoolFilter, type PoolSort } from "./livePlayersQuery";
import { holdingOf, type Holding } from "./playerStrip";

// What the Players list holds under the phone's strip, and under the table from tablets up.

interface ListQuery {
  search: string;
  filter: PoolFilter;
  sort: PoolSort;
  game: LiveGame | null;
  group: Holding | null;
  /** VIPs with a lineup, which the groups count. */
  vipCount: number;
}

export interface PlayerListing {
  /** What the chosen game and "Still to play" leave. */
  inGame: LivePoolPlayer[];
  /** That, narrowed by the search and the group. */
  matching: LivePoolPlayer[];
  /**
   * "Still to play" and its number beside the strip, following the group, game and search; null
   * while it is off and would narrow nothing.
   */
  stillToPlay: number | null;
}

/** Whether anyone in the pool has a game left to play. */
export const anyStillToPlay = (pool: LivePoolPlayer[]) =>
  pool.some(
    (player) =>
      player.gameStatus === "pre-game" || player.gameStatus === "in-progress",
  );

export function playerListing(
  pool: LivePoolPlayer[],
  { search, filter, sort, game, group, vipCount }: ListQuery,
): PlayerListing {
  const inPlay = (player: LivePoolPlayer) =>
    !game || playsIn(player.team, game);
  const inGroup = (player: LivePoolPlayer) =>
    !group || holdingOf(player, vipCount) === group;
  const found = queryPool(pool, { search, filter: "all", sort }).filter(
    (player) => inPlay(player) && inGroup(player),
  );
  const left = queryPool(found, {
    search: "",
    filter: "still-to-play",
    sort,
  });
  const narrows = left.length < found.length && anyStillToPlay(pool);
  return {
    inGame: queryPool(pool, { search: "", filter, sort }).filter(inPlay),
    matching: queryPool(pool, { search, filter, sort }).filter(
      (player) => inPlay(player) && inGroup(player),
    ),
    stillToPlay: narrows || filter === "still-to-play" ? left.length : null,
  };
}
