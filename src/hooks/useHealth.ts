import { useMemo } from "react";
import { useLatestSnapshot } from "./useSnapshot";
import { useSnapshotClock } from "./useSnapshotClock";
import { describeFreshness } from "../lib/snapshotStatus";

export function useHealth() {
  const outcome = useLatestSnapshot();
  const snapshot = outcome.kind === "ready" ? outcome.snapshot : undefined;
  const now = useSnapshotClock();

  const freshness = useMemo(
    () => (snapshot ? describeFreshness(snapshot, now) : null),
    [snapshot, now],
  );

  const sports = useMemo(() => {
    if (!snapshot || !freshness) {
      return [];
    }

    return Object.entries(snapshot.sports).map(([sport, details]) => ({
      sport,
      status: freshness.sports[sport],
      updatedAt: details.updated_at,
    }));
  }, [snapshot, freshness]);

  return {
    outcome,
    snapshotAgeSeconds: freshness?.ageSeconds ?? null,
    hasLiveStale: freshness?.hasLiveStale ?? false,
    sports,
  };
}
