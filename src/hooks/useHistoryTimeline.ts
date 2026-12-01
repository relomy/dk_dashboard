import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "../lib/api";
import {
  manifestWindowPaths,
  snapshotsNewestFirst,
} from "../lib/manifestWindow";
import type { DayManifest } from "../lib/types";
import { useLatestPointer } from "./useSnapshot";

export function useHistoryTimeline(enabled: boolean) {
  const { pointer, isLoading, error } = useLatestPointer({ enabled });

  const range = pointer ? manifestWindowPaths(pointer) : undefined;
  const todayManifestPath = range?.today;
  const yesterdayManifestPath = range?.yesterday;

  const todayManifestQuery = useQuery({
    queryKey: ["history-timeline-manifest", todayManifestPath],
    enabled: Boolean(todayManifestPath) && enabled,
    queryFn: () =>
      fetchJson<DayManifest>(
        `/api/snapshot?path=${encodeURIComponent(todayManifestPath!)}`,
      ),
    staleTime: 300_000,
  });

  const yesterdayManifestQuery = useQuery({
    queryKey: ["history-timeline-manifest", yesterdayManifestPath],
    enabled: false,
    queryFn: () =>
      fetchJson<DayManifest>(
        `/api/snapshot?path=${encodeURIComponent(yesterdayManifestPath!)}`,
      ),
    staleTime: 300_000,
  });

  const snapshots = useMemo(() => {
    return snapshotsNewestFirst(
      todayManifestQuery.data?.snapshots ?? [],
      yesterdayManifestQuery.data?.snapshots ?? [],
    );
  }, [todayManifestQuery.data, yesterdayManifestQuery.data]);

  return {
    latest: { snapshotAt: pointer?.snapshot_at, isLoading, error },
    todayManifestPath,
    todayManifestQuery,
    yesterdayManifestPath,
    yesterdayManifestQuery,
    snapshots,
  };
}
