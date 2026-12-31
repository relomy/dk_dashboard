import { upcomingSports } from "./liveDay";
import { resolvePrimaryContest } from "./liveModel";
import { buildPerVipIndex, resolveVipMetricMatchKey } from "./perVipKeys";
import { numberOrNull } from "./playerPool";
import { isUserName } from "./recentResults";
import type { Snapshot } from "./types";

const LAST_SPORT_KEY = "dk_dashboard_last_sport";

/** The sport last shown on Live, or null when nothing is remembered or storage is unavailable. */
export function readLastViewedSport(): string | null {
  try {
    return globalThis.localStorage.getItem(LAST_SPORT_KEY) || null;
  } catch {
    return null;
  }
}

export function writeLastViewedSport(sport: string): void {
  try {
    globalThis.localStorage.setItem(LAST_SPORT_KEY, sport);
  } catch {
    // Storage can be blocked (private windows, site data off); landing just falls back.
  }
}

/** The sport's primary contest, or null when none is configured or it is absent from the snapshot. */
function primaryContestOf(snapshot: Snapshot, sport: string) {
  const { primary_contest: configured, contests } = snapshot.sports[sport];
  return configured ? resolvePrimaryContest(contests, configured) : null;
}

/** Epoch milliseconds of an ISO-8601 timestamp; missing or unparseable values are the oldest possible. */
function timestampAt(iso: string | null | undefined): number {
  const parsed = iso ? Date.parse(iso) : Number.NaN;
  return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
}

/** The sport whose primary contest completed last; the first sport wins a tie. Null when none completed. */
function findLatestCompletedSport(
  snapshot: Snapshot,
  sports: string[],
): string | null {
  let latestSport: string | null = null;
  let latestCompletion = Number.NEGATIVE_INFINITY;
  for (const sport of sports) {
    const contest = primaryContestOf(snapshot, sport);
    if (contest?.state !== "completed") continue;
    const completion = timestampAt(contest.completed_at ?? contest.start_time);
    if (latestSport === null || completion > latestCompletion) {
      latestSport = sport;
      latestCompletion = completion;
    }
  }
  return latestSport;
}

/**
 * The sport the home page opens on: the first sport whose primary contest is live, then the sport whose
 * primary contest completed most recently, then the last-viewed sport if the snapshot still has it, then
 * the first sport. A sport with only an upcoming contest comes after those in `sports`, soonest first.
 * Cancelled contests never count as completed. Null only when the snapshot has neither.
 */
export function chooseLandingSport(
  snapshot: Snapshot,
  lastViewed: string | null,
  now: number,
): string | null {
  const sports = Object.keys(snapshot.sports);

  const liveSport = sports.find(
    (sport) => primaryContestOf(snapshot, sport)?.state === "live",
  );
  if (liveSport) return liveSport;

  const latestCompletedSport = findLatestCompletedSport(snapshot, sports);
  if (latestCompletedSport) return latestCompletedSport;

  const all = [...sports, ...upcomingSports(snapshot, now)];
  if (lastViewed && all.includes(lastViewed)) return lastViewed;

  return all[0] ?? null;
}

/**
 * The live primary contest's VIP lineup that belongs to the DraftKings username, as a link to its VIPs view.
 * Contests are tried last-viewed sport first, then in tab order; within a contest the best rank wins (the lineup's
 * rank, else its standings rank, as the VIPs view shows it), and an unranked lineup comes after every ranked one.
 * Null when no live primary contest has such a lineup.
 */
export function findMyLiveLineup(
  snapshot: Snapshot,
  username: string,
  lastViewed: string | null,
): { sport: string; vipKey: string } | null {
  const sports = Object.keys(snapshot.sports);
  const ordered =
    lastViewed && sports.includes(lastViewed)
      ? [lastViewed, ...sports.filter((sport) => sport !== lastViewed)]
      : sports;
  for (const sport of ordered) {
    const contest = primaryContestOf(snapshot, sport);
    if (contest?.state !== "live") continue;
    const standingsByKey = buildPerVipIndex(
      Array.isArray(contest.standings) ? contest.standings : [],
    );
    let best: { vipKey: string; rank: number } | null = null;
    for (const lineup of Array.isArray(contest.vip_lineups)
      ? contest.vip_lineups
      : []) {
      if (!lineup.display_name || !isUserName(lineup.display_name, username))
        continue;
      const vipKey =
        lineup.entry_key || lineup.vip_entry_key || lineup.display_name;
      const metricKey = resolveVipMetricMatchKey(lineup);
      const standing = metricKey ? standingsByKey.get(metricKey) : undefined;
      const rank =
        numberOrNull(lineup.rank) ??
        numberOrNull(standing?.rank) ??
        Number.POSITIVE_INFINITY;
      if (!best || rank < best.rank) best = { vipKey, rank };
    }
    if (best) return { sport, vipKey: best.vipKey };
  }
  return null;
}
