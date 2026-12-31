import { useEffect, useState } from "react";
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
import { upcomingSports } from "../lib/liveDay";
import { useSnapshotClock } from "../hooks/useSnapshotClock";
import { describeFreshness } from "../lib/snapshotStatus";

/** How long Home waits for the DraftKings username before it opens the first live sport without it. */
const USERNAME_WAIT_MS = 1500;

/** The home page: sends the visitor to their own live lineup's VIPs view, else the Live view of the sport they should see first. */
function Landing() {
  const outcome = useLatestSnapshot();
  const now = useSnapshotClock();
  const username = useEffectiveUsername({ retry: false });
  const [gaveUpOnUsername, setGaveUpOnUsername] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setGaveUpOnUsername(true), USERNAME_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  if (outcome.kind !== "ready")
    return <SnapshotNotReady outcome={outcome} title="Live" />;

  const { snapshot } = outcome;
  const lastViewed = readLastViewedSport();
  const { hasLiveStale } = describeFreshness(snapshot, now);
  if (hasLiveStale) {
    if (
      lastViewed &&
      (snapshot.sports[lastViewed] ||
        upcomingSports(snapshot, now).includes(lastViewed))
    ) {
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

  if (username.isPending && !gaveUpOnUsername)
    return <PageMessage>Loading…</PageMessage>;
  // A username that failed to load, or is too slow, leaves the home page on the first live sport.
  const mine = username.data
    ? findMyLiveLineup(snapshot, username.data, lastViewed)
    : null;
  if (mine) {
    const search = new URLSearchParams({ view: "vips", vip: mine.vipKey });
    return <Navigate to={`/live/${mine.sport}?${search}`} replace />;
  }

  const sport = chooseLandingSport(snapshot, lastViewed, now);
  if (!sport) {
    return (
      <PageMessage>No sports available in the latest snapshot.</PageMessage>
    );
  }

  return <Navigate to={`/live/${sport}`} replace />;
}

export default Landing;
