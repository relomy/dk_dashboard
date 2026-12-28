import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import CommandCenter from "../components/live/CommandCenter";
import PageMessage from "../components/PageMessage";
import SnapshotNotReady from "../components/SnapshotNotReady";
import { useRememberSport } from "../hooks/useRememberSport";
import { useLiveModel } from "../hooks/useLiveModel";
import { useLatestSnapshot } from "../hooks/useSnapshot";
import { useSnapshotClock } from "../hooks/useSnapshotClock";
import { withoutClocks } from "../lib/liveGames";
import { describeFreshness } from "../lib/snapshotStatus";
import type { LiveNotRenderableReason } from "../lib/liveModel";

function ContestsLink({
  sportKey,
  sportLabel,
}: {
  sportKey: string;
  sportLabel: string;
}) {
  return (
    <p>
      <Link
        to={`/contests?sport=${sportKey}`}
        className="text-foreground underline underline-offset-2"
      >
        See all {sportLabel} contests
      </Link>
    </p>
  );
}

function NotRenderable({
  reason,
  sportKey,
  sportLabel,
}: {
  reason: LiveNotRenderableReason;
  sportKey: string;
  sportLabel: string;
}) {
  switch (reason.kind) {
    case "sport-missing":
      return <p>This snapshot has no {sportLabel} data.</p>;
    case "no-primary-contest":
      return (
        <>
          <p>
            No primary contest is set for {sportLabel}, so there is nothing to
            follow live.
          </p>
          <ContestsLink sportKey={sportKey} sportLabel={sportLabel} />
        </>
      );
    case "primary-contest-missing":
      return (
        <>
          <p>The primary contest for {sportLabel} is not in this snapshot.</p>
          <ContestsLink sportKey={sportKey} sportLabel={sportLabel} />
        </>
      );
  }
}

function Live() {
  const { sport } = useParams();
  const outcome = useLatestSnapshot();
  const snapshot = outcome.kind === "ready" ? outcome.snapshot : undefined;

  const sportKey = sport?.toLowerCase();
  useRememberSport(sportKey);
  const result = useLiveModel(snapshot, sportKey);
  const now = useSnapshotClock();
  const stale =
    !!snapshot &&
    describeFreshness(snapshot, now).sports[sportKey ?? ""] !== "ok";
  const model = useMemo(() => {
    if (result?.kind !== "ready") return null;
    return stale ? withoutClocks(result.model) : result.model;
  }, [result, stale]);

  if (!sport || !sportKey) {
    return <PageMessage>No sport selected.</PageMessage>;
  }

  const sportLabel = sport.toUpperCase();
  const title = `Live: ${sportLabel}`;

  if (outcome.kind !== "ready")
    return <SnapshotNotReady outcome={outcome} title={title} />;

  if (!result) {
    return <PageMessage>Snapshot not available.</PageMessage>;
  }

  if (result.kind === "not-renderable") {
    return (
      <PageMessage title={title}>
        <NotRenderable
          reason={result.reason}
          sportKey={sportKey}
          sportLabel={sportLabel}
        />
      </PageMessage>
    );
  }

  return model && <CommandCenter model={model} title={title} />;
}

export default Live;
