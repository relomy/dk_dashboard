/** How often the app re-reads the feed while a page is open: the Live view's refetch and the Timeline's refresh. */
export const SNAPSHOT_POLL_MS = 300_000;

/** Expected interval between producer snapshots. */
export const SNAPSHOT_CADENCE_MS = 300_000;

/** Warn after four producer runs without a snapshot while a contest is live. */
export const SNAPSHOT_STALE_AFTER_MS = 4 * SNAPSHOT_CADENCE_MS;
export const SNAPSHOT_STALE_AFTER_SECONDS = SNAPSHOT_STALE_AFTER_MS / 1000;
