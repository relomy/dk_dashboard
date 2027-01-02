import { SNAPSHOT_STALE_AFTER_MS } from "./pollInterval";
import type { SportStatus } from "./types";

export interface SnapshotFreshness {
  /** Whole seconds since `snapshot_at`, or null when it does not parse. Display only. */
  ageSeconds: number | null;
  /** Each sport's Status (data freshness). */
  sports: Record<string, SportStatus>;
  /** Some sport is stale and has a live contest. */
  hasLiveStale: boolean;
}

/** The part of a Snapshot the freshness rule reads. */
export interface FreshnessInput {
  snapshot_at: string;
  sports: Record<
    string,
    { status: SportStatus; contests: ReadonlyArray<{ state: string }> }
  >;
}

function hasLiveContest(sport: FreshnessInput["sports"][string]): boolean {
  return sport.contests.some((contest) => contest.state === "live");
}

/** Four producer runs without a snapshot. `now` is epoch ms. */
export function isSnapshotOld(snapshotAt: string, now: number): boolean {
  return now - Date.parse(snapshotAt) >= SNAPSHOT_STALE_AFTER_MS;
}

/**
 * The one place that decides when snapshot data is stale. `now` is epoch ms.
 * A sport is `error` if the producer says so, else `stale` if the producer says
 * so or it has a live contest and the snapshot is at least four cadences old.
 */
export function describeFreshness(
  snapshot: FreshnessInput,
  now: number,
): SnapshotFreshness {
  const timestamp = Date.parse(snapshot.snapshot_at);
  const parsed = Number.isFinite(timestamp);
  const sports: Record<string, SportStatus> = {};
  let hasLiveStale = false;

  for (const [name, sport] of Object.entries(snapshot.sports)) {
    const live = hasLiveContest(sport);
    let status: SportStatus = "ok";
    if (sport.status === "error") {
      status = "error";
    } else if (
      sport.status === "stale" ||
      (live && isSnapshotOld(snapshot.snapshot_at, now))
    ) {
      status = "stale";
    }
    sports[name] = status;
    if (status === "stale" && live) hasLiveStale = true;
  }

  return {
    ageSeconds: parsed
      ? Math.max(0, Math.floor((now - timestamp) / 1000))
      : null,
    sports,
    hasLiveStale,
  };
}

/** The Status to report when one stands for every sport: error before stale before ok. */
export function worstStatus(statuses: SportStatus[]): SportStatus {
  if (statuses.includes("error")) return "error";
  return statuses.includes("stale") ? "stale" : "ok";
}
