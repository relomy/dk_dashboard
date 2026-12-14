import type { LiveCut } from "./generated/snapshot";
import type { LiveGolfSummary, LiveProjectedCut } from "./liveModelTypes";
import { numberOrNull, type PlayerPoolRow } from "./playerPool";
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

/** Whether a snapshot sport key is a DraftKings golf sport (trimmed, any case). */
export function isGolfSport(sport: string): boolean {
  return GOLF_SPORTS.has(sport.trim().toLowerCase());
}

/** DataGolf's data is called behind once it lags the snapshot by this much. */
const BEHIND_AFTER_MINUTES = 15;

function behindMinutes(
  asOf: string | undefined,
  snapshotAt: string,
): number | null {
  if (!asOf) return null;
  const minutes = Math.floor(
    (Date.parse(snapshotAt) - Date.parse(asOf)) / 60_000,
  );
  return minutes >= BEHIND_AFTER_MINUTES ? minutes : null;
}

/** Whether a golfer is mid-round: `thru` is a hole count, not "F" (finished) or absent (tee time, WD). */
function isMidRound(liveGolf: PlayerPoolRow["liveGolf"]): boolean {
  return liveGolf?.thru != null && liveGolf.thru !== "F";
}

/** The Projected cut card's figures; null without a Cut distribution. */
function projectedCut(
  liveCut: LiveCut | undefined,
  snapshotAt: string,
  midRound: boolean,
): LiveProjectedCut | null {
  const distribution = (liveCut?.distribution ?? [])
    .flatMap((entry) => {
      const scoreToPar = numberOrNull(entry.score_to_par);
      const pct = numberOrNull(entry.pct);
      return scoreToPar === null || pct === null ? [] : [{ scoreToPar, pct }];
    })
    .sort((a, b) => a.scoreToPar - b.scoreToPar);
  if (distribution.length === 0) return null;
  return {
    // Ascending order with a strict comparison keeps the lower score on a tie.
    likeliest: distribution.reduce((best, entry) =>
      entry.pct > best.pct ? entry : best,
    ),
    distribution,
    behindMinutes: midRound ? behindMinutes(liveCut?.as_of, snapshotAt) : null,
  };
}

/**
 * What the Players view says about Live golf: how many of the rows it lists lack it, how far
 * DataGolf's data lags the snapshot, and where the cut is likely to fall. Null for a sport without
 * golfers.
 */
export function summarizeLiveGolf(
  sport: string,
  {
    players,
    pool,
    liveCut,
    snapshotAt,
  }: {
    players: Player[];
    pool: PlayerPoolRow[];
    liveCut: LiveCut | undefined;
    snapshotAt: string;
  },
): LiveGolfSummary | null {
  if (!GOLF_SPORTS.has(sport)) return null;
  // Between rounds DataGolf has nothing new to send, so a lag then is no fault: say nothing unless a listed
  // golfer is mid-round.
  const midRound = pool.some((row) => isMidRound(row.liveGolf));
  const lacking = pool.filter((row) => !row.liveGolf).length;
  // Every golfer's `as_of` is the same DataGolf update time, so the first one found stands for all.
  const asOf = players.find((player) => player.live_golf)?.live_golf?.as_of;
  return {
    unmatched: lacking === pool.length ? null : lacking,
    // Judged by the listed rows, so the Cut column never shows without a figure in it. Edge case: a cut
    // in play while no listed row has `make_cut_pct` hides the column.
    cutInPlay: pool.some((row) => typeof row.liveGolf?.makeCutPct === "number"),
    projectedCut: projectedCut(liveCut, snapshotAt, midRound),
    behindMinutes: midRound ? behindMinutes(asOf, snapshotAt) : null,
  };
}
