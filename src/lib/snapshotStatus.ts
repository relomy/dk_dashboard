import { SNAPSHOT_STALE_AFTER_MS } from "./pollInterval";
import type { SportSnapshot, SportStatus } from "./types";

export function hasLiveContest(sport: SportSnapshot): boolean {
  return sport.contests.some((contest) => contest.state === "live");
}

export function sportStatus(
  sport: SportSnapshot,
  snapshotAt: string,
  now: number,
): SportStatus {
  if (sport.status === "error") return "error";
  const timestamp = Date.parse(snapshotAt);
  if (
    sport.status === "stale" ||
    (hasLiveContest(sport) &&
      Number.isFinite(timestamp) &&
      now - timestamp >= SNAPSHOT_STALE_AFTER_MS)
  ) {
    return "stale";
  }
  return "ok";
}

export function snapshotHasLiveStaleSport(
  sports: Record<string, SportSnapshot>,
  snapshotAt: string,
  now: number,
): boolean {
  return Object.values(sports).some(
    (sport) =>
      sportStatus(sport, snapshotAt, now) === "stale" && hasLiveContest(sport),
  );
}
