import type { LiveGolfSummary } from "./liveModelTypes";
import type { PlayerPoolRow } from "./playerPool";
import type { Player } from "./types";

// Live golf: DataGolf's in-tournament state for the golfers of a golf sport's player pool.

/** The snapshot's sport keys for DraftKings golf: the only sports whose players can carry Live golf. */
const GOLF_SPORTS = new Set([
  "golf",
  "pgamain",
  "pgaweekend",
  "pgashowdown",
  "weekendgolf",
]);

/** DataGolf's data is called behind once it lags the snapshot by this much. */
const BEHIND_AFTER_MINUTES = 15;

/** Every golfer's `as_of` is the same DataGolf update time, so the first one found stands for all. */
function behindMinutes(players: Player[], snapshotAt: string): number | null {
  const asOf = players.find((player) => player.live_golf)?.live_golf?.as_of;
  if (!asOf) return null;
  const minutes = Math.floor(
    (Date.parse(snapshotAt) - Date.parse(asOf)) / 60_000,
  );
  return minutes >= BEHIND_AFTER_MINUTES ? minutes : null;
}

/**
 * What the Players view says about Live golf: how many of the rows it lists lack it, and how far
 * DataGolf's data lags the snapshot. Null for a sport without golfers.
 */
export function summarizeLiveGolf(
  sport: string,
  {
    players,
    pool,
    snapshotAt,
  }: { players: Player[]; pool: PlayerPoolRow[]; snapshotAt: string },
): LiveGolfSummary | null {
  if (!GOLF_SPORTS.has(sport)) return null;
  const lacking = pool.filter((row) => !row.standing).length;
  return {
    unmatched: lacking === pool.length ? null : lacking,
    behindMinutes: behindMinutes(players, snapshotAt),
  };
}
