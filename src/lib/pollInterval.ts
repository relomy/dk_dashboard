/** How often the app re-reads the feed while a page is open: the Live view's refetch and the Timeline's refresh. */
export const SNAPSHOT_POLL_MS = 300_000;

/** Warn after three missed polls while a contest is live. */
export const SNAPSHOT_STALE_AFTER_SECONDS = (SNAPSHOT_POLL_MS * 3) / 1000;
