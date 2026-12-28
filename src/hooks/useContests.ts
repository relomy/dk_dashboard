import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { mergeContests, type ContestItem } from "../lib/contestList";
import { snapshotContests } from "../lib/contestSnapshot";
import { unsupportedSnapshotMessage } from "../lib/interpretedSnapshot";
import { liveModelFor } from "./useLiveModel";
import { useEffectiveUsername, useRecentResults } from "./useRecentResults";
import { useReplayList } from "./useReplayList";
import { useLatestSnapshot } from "./useSnapshot";
import { useSnapshotClock } from "./useSnapshotClock";

export interface ContestsData {
  loading: boolean;
  items: ContestItem[];
  now: number;
  /** What could not be loaded, in words; empty when every source answered. */
  failed: string[];
  retry: () => void;
  /** Null until known, or when it could not be read. */
  username: string | null;
  /** Whether the results file is there; null when it could not be read. */
  hasResults: boolean | null;
  /** Why a snapshot this dashboard can't read adds no contests; null otherwise. */
  unsupported: string | null;
}

/** Every contest the three sources know about. A source that fails leaves the others' contests. */
export function useContests(): ContestsData {
  const outcome = useLatestSnapshot();
  const results = useRecentResults();
  const replayList = useReplayList();
  const username = useEffectiveUsername();
  const now = useSnapshotClock();
  const queryClient = useQueryClient();

  const snapshot = outcome.kind === "ready" ? outcome.snapshot : undefined;
  const name = username.data ?? null;
  const items = useMemo(
    () =>
      mergeContests({
        snapshot: snapshot
          ? snapshotContests(
              snapshot,
              now,
              (sport) => {
                const built = liveModelFor(snapshot, sport);
                return built.kind === "ready" ? built.model : null;
              },
              name,
            )
          : [],
        replays: replayList.data?.replays ?? [],
        results: results.data?.results ?? null,
        username: name,
        now,
      }),
    [snapshot, replayList.data, results.data, name, now],
  );

  // A failed refresh keeps what is on screen, so only a source with nothing has failed.
  const sources = [
    { query: replayList, what: "replays" },
    { query: results, what: "final results" },
    { query: username, what: "your entries" },
  ].filter(({ query }) => query.isError && query.data === undefined);
  const failed = sources.map(({ what }) => what);
  if (outcome.kind === "error") failed.unshift("running and upcoming contests");

  return {
    loading:
      outcome.kind === "loading" ||
      results.isPending ||
      replayList.isPending ||
      username.isPending,
    items,
    now,
    failed,
    retry: () => {
      for (const { query } of sources) void query.refetch();
      if (outcome.kind === "error") {
        void queryClient.refetchQueries({ queryKey: ["latest"] });
        void queryClient.refetchQueries({ queryKey: ["snapshot"] });
      }
    },
    username: name,
    hasResults:
      results.data === undefined ? null : results.data.results !== null,
    unsupported:
      outcome.kind === "unsupported"
        ? unsupportedSnapshotMessage(outcome.version)
        : null,
  };
}
