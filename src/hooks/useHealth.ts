import { useMemo } from "react";
import { useLatestSnapshot } from "./useSnapshot";
import { useSnapshotClock } from "./useSnapshotClock";
import { sportStatus } from "../lib/snapshotStatus";

export function useHealth() {
  const outcome = useLatestSnapshot();
  const snapshot = outcome.kind === "ready" ? outcome.snapshot : undefined;
  const now = useSnapshotClock();

  const snapshotAgeSeconds = useMemo(() => {
    if (!snapshot) {
      return null;
    }

    const snapshotAtMs = new Date(snapshot.snapshot_at).getTime();

    if (Number.isNaN(snapshotAtMs) || now === 0) {
      return null;
    }

    return Math.max(0, Math.floor((now - snapshotAtMs) / 1000));
  }, [snapshot, now]);

  const sports = useMemo(() => {
    if (!snapshot) {
      return [];
    }

    return Object.entries(snapshot.sports).map(([sport, details]) => ({
      sport,
      status: snapshot
        ? sportStatus(details, snapshot.snapshot_at, now)
        : details.status,
      updatedAt: details.updated_at,
    }));
  }, [snapshot, now]);

  return { outcome, snapshotAgeSeconds, sports };
}
