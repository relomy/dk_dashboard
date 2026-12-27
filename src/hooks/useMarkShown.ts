import { useEffect, useSyncExternalStore } from "react";
import type { ShiftsFeed } from "../lib/shifts";

/**
 * Tells the Shifts feed which items are on screen: call it from whatever renders them, with the ids it renders.
 *
 * It reports after each build of the feed and each change of ids, and only while the tab is visible. A tab coming
 * back is not itself a report, so items that arrived while it was hidden stay unseen through the visit.
 */
export function useMarkShown(feed: ShiftsFeed, ids: string[]): void {
  const items = useSyncExternalStore(feed.subscribe, feed.feed);
  const key = JSON.stringify(ids);
  useEffect(() => {
    if (document.visibilityState === "visible")
      feed.markShown(JSON.parse(key) as string[]);
  }, [feed, items, key]);
}
