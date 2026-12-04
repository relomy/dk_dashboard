import { Navigate } from "react-router-dom";
import PageMessage from "../components/PageMessage";
import { useLatestSnapshot } from "../hooks/useSnapshot";
import { unsupportedSnapshotMessage } from "../lib/interpretedSnapshot";
import { chooseLandingSport, readLastViewedSport } from "../lib/landing";
import { useSnapshotClock } from "../hooks/useSnapshotClock";
import { snapshotHasLiveStaleSport } from "../lib/snapshotStatus";

/** The home page: sends the visitor to the Live view for the sport they should see first. */
function Landing() {
  const outcome = useLatestSnapshot();
  const now = useSnapshotClock();

  if (outcome.kind === "loading") {
    return <PageMessage>Loading live snapshot...</PageMessage>;
  }

  if (outcome.kind === "error") {
    return <PageMessage tone="error">{outcome.error.message}</PageMessage>;
  }

  if (outcome.kind === "unsupported")
    return (
      <PageMessage>{unsupportedSnapshotMessage(outcome.version)}</PageMessage>
    );

  const { snapshot } = outcome;
  const lastViewed = readLastViewedSport();
  const hasStaleLiveSport = snapshotHasLiveStaleSport(
    snapshot.sports,
    snapshot.snapshot_at,
    now,
  );
  if (hasStaleLiveSport) {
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

  const sport = chooseLandingSport(snapshot, lastViewed);
  if (!sport) {
    return (
      <PageMessage>No sports available in the latest snapshot.</PageMessage>
    );
  }

  return <Navigate to={`/live/${sport}`} replace />;
}

export default Landing;
