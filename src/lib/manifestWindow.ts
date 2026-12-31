import type { LatestResponse, ManifestSnapshotSummary } from "./types";

/**
 * The manifest range History reads: today's manifest plus yesterday's (UTC), as `/api/latest` names them.
 */
export function manifestWindowPaths(
  latest: Pick<
    LatestResponse,
    "manifest_today_path" | "manifest_yesterday_path"
  >,
): {
  today: string;
  yesterday: string | undefined;
} {
  return {
    today: latest.manifest_today_path,
    yesterday: latest.manifest_yesterday_path || undefined,
  };
}

/**
 * The snapshots of several manifests merged, one per `snapshot_at` (the first listed wins), newest first.
 * One with no sports, which holds only upcoming contests, has nothing to look back at and is left out.
 */
export function snapshotsNewestFirst(
  ...lists: ManifestSnapshotSummary[][]
): ManifestSnapshotSummary[] {
  const seen = new Set<string>();
  const unique: ManifestSnapshotSummary[] = [];
  for (const item of lists.flat()) {
    if (item.sports_present.length === 0 || seen.has(item.snapshot_at))
      continue;
    seen.add(item.snapshot_at);
    unique.push(item);
  }
  return unique.sort((a, b) => b.snapshot_at.localeCompare(a.snapshot_at));
}
