import { Navigate } from "react-router-dom";
import PageMessage from "../components/PageMessage";
import SnapshotNotReady from "../components/SnapshotNotReady";
import { useLatestSnapshot } from "../hooks/useSnapshot";
import { useEffectiveUsername } from "../hooks/useRecentResults";
import {
  chooseLandingSport,
  findMyLiveLineup,
  readLastViewedSport,
} from "../lib/landing";
import { useSnapshotClock } from "../hooks/useSnapshotClock";
import { describeFreshness } from "../lib/snapshotStatus";

/** The home page: sends the visitor to their own live lineup's VIPs view, else the Live view of the sport they should see first. */
function Landing() {
  const outcome = useLatestSnapshot();
  const now = useSnapshotClock();
  const username = useEffectiveUsername();

  if (outcome.kind !== "ready")
    return <SnapshotNotReady outcome={outcome} title="Live" />;

  const { snapshot } = outcome;
  const lastViewed = readLastViewedSport();
  const { hasLiveStale } = describeFreshness(snapshot, now);
  if (hasLiveStale) {
    if (lastViewed && snapshot.sports[lastViewed]) {
      return <Navigate to={`/live/${lastViewed}`} replace />;
    }
    const updatedAt = new Date(snapshot.snapshot_at);
    return (
      <PageMessage>
        Live contest data is stale. Last update:{" "}
        {Number.isNaN(updatedAt.getTime())
          ? "unknown"
          : updatedAt.toLocaleString()}
        .
      </PageMessage>
    );
  }

  if (username.isPending) return <PageMessage>Loading…</PageMessage>;
  // A username that failed to load leaves the home page on the first live sport.
  const mine = username.data
    ? findMyLiveLineup(snapshot, username.data, lastViewed)
    : null;
  if (mine) {
    const search = new URLSearchParams({ view: "vips", vip: mine.vipKey });
    return <Navigate to={`/live/${mine.sport}?${search}`} replace />;
  }

  const sport = chooseLandingSport(snapshot, lastViewed);
  if (!sport) {
    return (
      <PageMessage>No sports available in the latest snapshot.</PageMessage>
    );
  }

  return <Navigate to={`/live/${sport}`} replace />;
}

export default Landing;
