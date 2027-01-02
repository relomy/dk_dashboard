import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { useLatestSnapshot } from "../hooks/useSnapshot";
import { useLiveModel } from "../hooks/useLiveModel";
import { createShiftsFeed, type ShiftsFeed } from "../lib/shifts";
import { ShiftsContext } from "./ShiftsContext";

/**
 * Gives every signed-in User the Shifts feed. `sport` is the sport the feed follows: the one on screen, else the
 * last-viewed one, as the app shell resolves it.
 *
 * Hands the feed each Live model build for `sport` and whether the tab is visible; the feed decides what counts as
 * seen. Nothing here renders anything.
 */
export function ShiftsProvider({
  sport,
  feed: given,
  children,
}: {
  sport: string | null;
  /** A ready-made feed to provide, for tests. */
  feed?: ShiftsFeed;
  children: ReactNode;
}) {
  const [feed] = useState(() => given ?? createShiftsFeed());
  const outcome = useLatestSnapshot();
  const snapshot = outcome.kind === "ready" ? outcome.snapshot : undefined;
  const sportKey = sport?.toLowerCase() ?? null;
  const result = useLiveModel(snapshot, sportKey);
  const model = result?.kind === "ready" ? result.model : null;

  // A layout effect, so the feed knows whether the tab is visible before the first build is recorded and before
  // any page's effects report what they show.
  useLayoutEffect(() => {
    const report = () =>
      feed.setVisible(document.visibilityState === "visible");
    report();
    document.addEventListener("visibilitychange", report);
    return () => {
      document.removeEventListener("visibilitychange", report);
      feed.stop();
    };
  }, [feed]);

  useEffect(() => feed.record(model), [feed, model]);

  return (
    <ShiftsContext.Provider value={feed}>{children}</ShiftsContext.Provider>
  );
}
