import {
  keepPreviousData,
  queryOptions,
  skipToken,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { fetchJson } from "../lib/api";
import {
  interpretSnapshot,
  isSupportedSnapshot,
  unsupportedVersion,
} from "../lib/interpretedSnapshot";
import { SNAPSHOT_POLL_MS } from "../lib/pollInterval";
import type { LatestResponse, Snapshot } from "../lib/types";

/** What a caller sees of a snapshot: exactly one of these. */
export type SnapshotOutcome =
  | { kind: "loading" }
  | { kind: "error"; error: Error }
  | { kind: "unsupported"; version: string }
  | { kind: "ready"; snapshot: Snapshot };

/** What the Latest reader adds to a ready snapshot: the pointer's path, a way to re-read it, and a failed re-read. */
export type LatestSnapshotOutcome =
  | Exclude<SnapshotOutcome, { kind: "ready" }>
  | (Extract<SnapshotOutcome, { kind: "ready" }> & {
      latestPath: string;
      refresh: () => Promise<unknown>;
      refreshError: Error | null;
    });

/** The Latest pointer refreshes on its own schedule. Module-private: read it through `useLatestPointer`. */
const latestPointerOptions = queryOptions({
  queryKey: ["latest"],
  queryFn: () => fetchJson<LatestResponse | null>("/api/latest"),
  staleTime: 60_000,
  refetchInterval: SNAPSHOT_POLL_MS,
});

/** The pointer fields callers use. */
export type LatestPointer = Pick<
  LatestResponse,
  | "latest_snapshot_path"
  | "snapshot_at"
  | "manifest_today_path"
  | "manifest_yesterday_path"
>;

// Any code reading the Latest pointer must go through this hook, so its key and timing live in one place.
export function useLatestPointer({ enabled }: { enabled: boolean }): {
  pointer: LatestPointer | null | undefined;
  isLoading: boolean;
  error: Error | null;
} {
  const query = useQuery({ ...latestPointerOptions, enabled });
  const data = query.data;
  return {
    pointer: data && {
      latest_snapshot_path: data.latest_snapshot_path,
      snapshot_at: data.snapshot_at,
      manifest_today_path: data.manifest_today_path,
      manifest_yesterday_path: data.manifest_yesterday_path,
    },
    isLoading: query.isLoading,
    error: query.error,
  };
}

/** All observers of a snapshot path share its cached interpretation. */
function snapshotOptions(path: string | undefined) {
  return queryOptions({
    queryKey: ["snapshot", path],
    queryFn: path
      ? () =>
          fetchJson<unknown>(
            `/api/snapshot?path=${encodeURIComponent(path)}`,
          ).then(interpretSnapshot)
      : skipToken,
    // A loaded Latest path is immutable (ADR-0001). History opts into re-checking it.
    // Preserve the interpreter's root identity and raw provenance on explicit refetches.
    structuralSharing: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/**
 * How a chosen snapshot is retained. `latest` follows the pointer: the previous snapshot stays `ready`
 * while the next downloads. `history` is a pinned snapshot: it never holds a previous one, and is
 * re-checked on focus and reconnect once five minutes old.
 */
export type SnapshotRetention = "latest" | "history";

const retentionOptions = {
  latest: { placeholderData: keepPreviousData },
  history: {
    staleTime: 300_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  },
} as const;

function errorOutcome(failure: unknown): { kind: "error"; error: Error } {
  return {
    kind: "error",
    error: failure instanceof Error ? failure : new Error(String(failure)),
  };
}

/**
 * A snapshot at a chosen path: fetch, interpret and gate. Latest and History both read through this.
 * `loading` also covers "no path yet". `refetch` re-downloads the same path on request.
 * Snapshot paths are immutable (ADR-0001), so Latest and History safely share the ['snapshot', path]
 * cache entry despite their different staleTime.
 */
export function useSnapshotAt(
  path: string | undefined,
  retention: SnapshotRetention,
): { outcome: SnapshotOutcome; refetch: () => Promise<unknown> } {
  const query = useQuery({
    ...snapshotOptions(path),
    ...retentionOptions[retention],
  });
  const { refetch } = query;
  // History reports its failed re-check. Latest can still show the cached immutable snapshot.
  if (query.error && (retention === "history" || !query.data)) {
    return { outcome: errorOutcome(query.error), refetch };
  }
  if (query.data) {
    return {
      outcome: isSupportedSnapshot(query.data)
        ? { kind: "ready", snapshot: query.data }
        : { kind: "unsupported", version: unsupportedVersion(query.data) },
      refetch,
    };
  }
  return { outcome: { kind: "loading" }, refetch };
}

/**
 * The snapshot the Latest pointer names. The previous snapshot stays `ready` while the next one downloads,
 * and when re-reading the pointer fails.
 * A ready outcome also carries `latestPath` (what the pointer names now), `refresh` (re-read the
 * pointer; a new path then loads its snapshot) and `refreshError` (the last re-read failed; null once one succeeds).
 */
export function useLatestSnapshot(): LatestSnapshotOutcome {
  const queryClient = useQueryClient();
  const { pointer, error } = useLatestPointer({ enabled: true });
  const pointerPath = pointer?.latest_snapshot_path;
  const path = typeof pointerPath === "string" ? pointerPath : undefined;
  const { outcome } = useSnapshotAt(path, "latest");

  // A failed pointer refetch keeps the cached pointer, so a snapshot that is ready for it stays on screen.
  if (error && (!path || outcome.kind !== "ready")) return errorOutcome(error);
  if (!path) {
    if (pointer === undefined) return { kind: "loading" };
    return errorOutcome(new Error("Snapshot not available."));
  }
  if (outcome.kind !== "ready") return outcome;
  const refresh = () =>
    queryClient.refetchQueries({
      queryKey: latestPointerOptions.queryKey,
      exact: true,
    });
  return { ...outcome, latestPath: path, refresh, refreshError: error };
}
