import { useEffect, useSyncExternalStore, useLayoutEffect } from "react";
import { useParams } from "react-router-dom";
import { SummaryView } from "../components/shifts/SummaryView";
import PageMessage from "../components/PageMessage";
import { ReplayLink } from "../components/replay/ReplayLink";
import { useProfiles } from "../context/ProfileContext";
import { LOOK_AGAIN_MS } from "../hooks/useReplay";
import { useLatestSnapshot } from "../hooks/useSnapshot";
import SnapshotNotReady from "../components/SnapshotNotReady";
import { useLiveModel } from "../hooks/useLiveModel";
import { useShiftsFeed } from "../hooks/useShiftsFeed";
import type { LiveModel } from "../lib/liveModel";
import { seenMarkState, type ShiftsFeed } from "../lib/shifts";

/** The "since you looked" Summary. Opening it marks everything seen. */
function Summary({ feed, model }: { feed: ShiftsFeed; model: LiveModel }) {
  const comparison = useSyncExternalStore(feed.subscribe, feed.comparison);
  const { activeProfile } = useProfiles();
  useEffect(() => {
    const open = () => {
      if (document.visibilityState === "visible") feed.openSummary(model.sport);
    };
    open();
    document.addEventListener("visibilitychange", open);
    return () => document.removeEventListener("visibilitychange", open);
  }, [feed, model.sport, comparison]);
  if (comparison?.sport !== model.sport)
    return <PageMessage>Loading shifts...</PageMessage>;
  return (
    <SummaryView
      comparison={comparison}
      model={model}
      username={activeProfile.rules.username}
    />
  );
}

/** The page shell: the heading, with the way into the contest's replay, above the Summary. */
function ShiftsPage({ feed, model }: { feed: ShiftsFeed; model: LiveModel }) {
  // The Summary keeps its starting point until the Shifts page is left.
  useEffect(() => feed.holdPage(), [feed]);
  const { id, state } = model.contest;
  // Where the Summary counts from, for the replay's "you last looked" mark.
  const seenAt = useSyncExternalStore(feed.subscribe, feed.seenSnapshotAt);
  return (
    <div className="mx-auto max-w-5xl space-y-3 p-4">
      <div className="flex items-center gap-4">
        <h1 className="text-xl font-semibold tracking-tight">Shifts</h1>
        <ReplayLink
          contestId={id}
          openLabel={state === "live" ? "Contest so far" : "Replay"}
          keepAskingMs={state === "live" && LOOK_AGAIN_MS}
          className="ml-auto h-11 rounded-md px-2 text-sm"
          state={seenAt === null ? undefined : seenMarkState(seenAt)}
        />
      </div>
      <Summary feed={feed} model={model} />
    </div>
  );
}

/**
 * Tells the feed when the tab is hidden and shown. A layout effect, so this listens before the Summary does and
 * the restart after a long absence comes before the Summary marks things seen.
 */
function useReportPageVisibility(feed: ShiftsFeed | null) {
  useLayoutEffect(() => {
    if (!feed) return;
    const report = () =>
      feed.setPageVisible(document.visibilityState === "visible");
    report();
    document.addEventListener("visibilitychange", report);
    return () => document.removeEventListener("visibilitychange", report);
  }, [feed]);
}

function Shifts() {
  const { sport } = useParams();
  const feed = useShiftsFeed();
  const outcome = useLatestSnapshot();
  const snapshot = outcome.kind === "ready" ? outcome.snapshot : undefined;
  const result = useLiveModel(snapshot, sport?.toLowerCase());
  useReportPageVisibility(feed);

  if (outcome.kind !== "ready")
    return <SnapshotNotReady outcome={outcome} title="Shifts" />;
  if (!feed || !result) return <PageMessage>Loading shifts...</PageMessage>;
  if (result.kind === "not-renderable")
    return (
      <PageMessage>There is nothing to follow live for this sport.</PageMessage>
    );
  return <ShiftsPage feed={feed} model={result.model} />;
}

export default Shifts;
