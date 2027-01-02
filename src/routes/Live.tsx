import { useMemo, type CSSProperties } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import CommandCenter from "../components/live/CommandCenter";
import { DayTabs } from "../components/live/DayTabs";
import { PhoneTabBar } from "../components/live/PhoneTabBar";
import { UpcomingView } from "../components/live/UpcomingView";
import PageMessage from "../components/PageMessage";
import SnapshotNotReady from "../components/SnapshotNotReady";
import { useIsPhone } from "../hooks/useMediaQuery";
import { useRememberSport } from "../hooks/useRememberSport";
import { useLiveModel } from "../hooks/useLiveModel";
import { useLatestSnapshot } from "../hooks/useSnapshot";
import { useSnapshotClock } from "../hooks/useSnapshotClock";
import { chosenTab, liveDay, type LiveDay } from "../lib/liveDay";
import { withoutClocks } from "../lib/liveGames";
import { describeFreshness } from "../lib/snapshotStatus";
import { sportKeyLabel } from "../lib/sport";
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

/** A link to a contest that has gone, or that the feed does not carry yet. */
function LinkNotice({ showing }: { showing: boolean }) {
  return (
    <p
      role="status"
      className="flex min-h-(--link-notice-height) items-center justify-center border-b bg-card px-4 py-1 text-center text-xs"
    >
      The contest in your link isn’t available.
      {showing ? " Showing the current one." : null}
    </p>
  );
}

/** What sits above the Live view takes height from its desktop layout. */
function aboveHeights(day: LiveDay): CSSProperties {
  return {
    "--day-tabs-height": day.tabs ? "4rem" : "0px",
    "--link-notice-height": day.linkUnavailable ? "2.25rem" : "0px",
  } as CSSProperties;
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
  const isPhone = useIsPhone();
  const [params] = useSearchParams();
  const day =
    snapshot && sportKey
      ? liveDay(snapshot, sportKey, {
          now,
          link: params.get("contest"),
          choice: chosenTab(params),
        })
      : null;
  const model = useMemo(() => {
    if (result?.kind !== "ready") return null;
    return stale ? withoutClocks(result.model) : result.model;
  }, [result, stale]);

  if (!sport || !sportKey) {
    return <PageMessage>No sport selected.</PageMessage>;
  }

  const sportLabel = sportKeyLabel(sport.toUpperCase());
  const title = `Live: ${sportLabel}`;

  if (outcome.kind !== "ready")
    return <SnapshotNotReady outcome={outcome} title={title} />;

  if (!result || !day) {
    return <PageMessage>Snapshot not available.</PageMessage>;
  }

  const upcoming = day.shows === "upcoming" ? day.upcoming : null;
  const showing = upcoming !== null || result.kind === "ready";
  let body;
  if (upcoming) {
    body = (
      <>
        <h1 className="sr-only">{title}</h1>
        <UpcomingView
          contest={upcoming}
          snapshotAt={outcome.snapshot.snapshot_at}
          now={now}
        />
        {isPhone ? (
          <>
            {/* Room for the floating tab bar. */}
            <div className="h-[calc(5.5rem+env(safe-area-inset-bottom))]" />
            <PhoneTabBar />
          </>
        ) : null}
      </>
    );
  } else if (result.kind === "not-renderable") {
    body = (
      <PageMessage title={title}>
        <NotRenderable
          reason={result.reason}
          sportKey={sportKey}
          sportLabel={sportLabel}
        />
      </PageMessage>
    );
  } else {
    body = model && <CommandCenter model={model} title={title} />;
  }

  return (
    <div style={aboveHeights(day)}>
      {day.linkUnavailable ? <LinkNotice showing={showing} /> : null}
      {day.tabs ? <DayTabs day={day} now={now} /> : null}
      {body}
    </div>
  );
}

export default Live;
