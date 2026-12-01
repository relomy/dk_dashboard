import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLatestSnapshot } from "../hooks/useSnapshot";
import { useLiveModel } from "../hooks/useLiveModel";
import type { LiveModel } from "../lib/liveModel";
import { createShiftsFeed } from "../lib/shifts";
import { ShiftsContext } from "./ShiftsContext";

/** How long a returning tab waits for a fresh build before the model it already shows counts as the visit. */
export const VISIT_SETTLE_MS = 3000;

/**
 * Gives every signed-in User the Shifts feed. `sport` is the sport the feed follows: the one on screen, else the
 * last-viewed one, as the app shell resolves it.
 *
 * Owns the Shifts feed and records each Live model build for `sport`, once per build. The page opening and the tab returning to visible are visits; polls
 * are not. A visit rides on the next build, since that is the data the user returns to; if none arrives within
 * `VISIT_SETTLE_MS` the current model is recorded as the visit. Nothing here renders anything.
 */
export function ShiftsProvider({
  sport,
  children,
}: {
  sport: string | null;
  children: ReactNode;
}) {
  const [feed] = useState(() => createShiftsFeed());
  const outcome = useLatestSnapshot();
  const snapshot = outcome.kind === "ready" ? outcome.snapshot : undefined;
  const sportKey = sport?.toLowerCase() ?? null;
  const result = useLiveModel(snapshot, sportKey);
  const model = result?.kind === "ready" ? result.model : null;

  const recordedModel = useRef<LiveModel | null>(null);
  const latestModel = useRef<LiveModel | null>(null);
  const visitPending = useRef(true);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  useEffect(() => {
    latestModel.current = model;
    if (!model || recordedModel.current === model) return;
    recordedModel.current = model;
    clearTimeout(settleTimer.current);
    const visit = visitPending.current;
    visitPending.current = false;
    feed.record(model, { visit });
  }, [model, feed]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      visitPending.current = true;
      clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(() => {
        const latest = latestModel.current;
        if (
          !visitPending.current ||
          !latest ||
          recordedModel.current !== latest
        )
          return;
        visitPending.current = false;
        feed.record(latest, { visit: true });
      }, VISIT_SETTLE_MS);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      clearTimeout(settleTimer.current);
    };
  }, [feed]);

  return (
    <ShiftsContext.Provider value={feed}>{children}</ShiftsContext.Provider>
  );
}
