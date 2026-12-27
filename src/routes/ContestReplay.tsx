import { useMemo } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { FactsStrip, Panel } from "../components/live/Panel";
import { LINEUP_COLUMN } from "../components/live/presentation";
import PageMessage from "../components/PageMessage";
import { ReplayChart } from "../components/replay/ReplayChart";
import {
  Lineup,
  ReplayRail,
  ReplayTabs,
  Transport,
  TurningPoints,
} from "../components/replay/ReplaySections";
import TopBarSlot from "../components/TopBarSlot";
import { useIsPhone, useMediaQuery } from "../hooks/useMediaQuery";
import { useReplay } from "../hooks/useReplay";
import { useReplayTime } from "../hooks/useReplayTime";
import { squareCorners } from "../lib/panel";
import type { Replay, ReplayVip } from "../lib/replay";
import {
  replayFacts,
  replayGaps,
  replayPanel,
  stepTime,
} from "../lib/replayView";

const weekday = (iso: string | null) =>
  iso === null || Number.isNaN(Date.parse(iso))
    ? null
    : new Date(iso).toLocaleDateString("en-US", { weekday: "long" });

/** "NFL Double Up, Sunday, top 160 of 367 paid", leaving out what the file doesn't say. */
function contestLine(replay: Replay): string {
  const { paidPlaces, entryCount } = replay;
  const of =
    entryCount === null ? "" : ` of ${entryCount.toLocaleString("en-US")}`;
  return [
    replay.contestName,
    weekday(replay.startTime),
    paidPlaces === null ? null : `top ${paidPlaces}${of} paid`,
  ]
    .filter(Boolean)
    .join(", ");
}

/** What the file can't show: the slate's end, and stretches with no snapshots. */
function Notes({ replay }: { replay: Replay }) {
  const gaps = replayGaps(replay);
  if (replay.endsFinal && gaps.length === 0) return null;
  return (
    <div className="pt-3 text-[13px] text-muted-foreground max-md:px-1 md:px-7">
      {replay.endsFinal ? null : (
        <p>
          This replay stops at {stepTime(replay, replay.steps.length - 1)},
          before the contest ended.
        </p>
      )}
      {gaps.map(({ before, after }) => (
        <p key={after}>
          No snapshots between {stepTime(replay, before)} and{" "}
          {stepTime(replay, after)}. Nothing is drawn for that stretch.
        </p>
      ))}
    </div>
  );
}

function ReplayPage({ replay, vip }: { replay: Replay; vip: ReplayVip }) {
  const isPhone = useIsPhone();
  const wide = useMediaQuery("(min-width: 1280px)");
  const holds = useMemo(() => vip.turningPoints.map((tp) => tp.step), [vip]);
  const time = useReplayTime(replay, holds);
  const step = time.step ?? replay.steps.length - 1;
  const index = replay.vips.indexOf(vip);
  const hrefFor = (item: ReplayVip) => {
    const search = new URLSearchParams({ vip: item.key });
    if (time.param !== null) search.set("t", time.param);
    return `?${search.toString()}`;
  };
  const list = { replay, vip, step, hrefFor };
  const turningPoints = (
    <TurningPoints
      replay={replay}
      vip={vip}
      step={time.step}
      onSeek={time.seek}
    />
  );
  return (
    <div>
      <h1 className="sr-only">Replay: {replay.contestName}</h1>
      <TopBarSlot>
        <Link
          to={`/my-contests/${replay.contestId}`}
          className="hidden max-w-md truncate text-muted-foreground md:block"
        >
          {contestLine(replay)}
        </Link>
      </TopBarSlot>
      {isPhone ? (
        <p className="flex h-10 items-center gap-2.5 px-4 text-[13px] text-muted-foreground">
          <Link to="/my-contests" className="shrink-0">
            ‹ My contests
          </Link>
          <b className="truncate font-semibold text-foreground">
            {replay.contestName}
          </b>
          <span className="ml-auto shrink-0">{weekday(replay.startTime)}</span>
        </p>
      ) : null}
      <div className="grid md:grid-cols-[256px_minmax(0,1fr)] xl:h-[calc(100vh-var(--app-header-height,37px))] xl:grid-cols-[256px_minmax(0,1fr)_320px]">
        {isPhone ? null : <ReplayRail {...list} />}
        <div className="min-w-0 p-3 md:p-0 md:pb-7 xl:overflow-y-auto">
          {isPhone ? <ReplayTabs {...list} /> : null}
          <Panel
            view={replayPanel(replay, vip, step)}
            corners={
              isPhone ? squareCorners(index, replay.vips.length) : undefined
            }
            time={stepTime(replay, step)}
            still={time.busy}
          >
            <ReplayChart replay={replay} vip={vip} time={time} />
            <Transport
              replay={replay}
              vip={vip}
              step={time.step}
              playing={time.playing}
              onToggle={time.togglePlay}
            />
          </Panel>
          <Notes replay={replay} />
          <FactsStrip facts={replayFacts(replay, vip)} />
          {wide ? null : <div className={LINEUP_COLUMN}>{turningPoints}</div>}
          <Lineup replay={replay} vip={vip} step={time.step} />
        </div>
        {wide ? (
          <aside className="ml-3 min-w-0 overflow-y-auto border-l px-5 py-[22px]">
            {turningPoints}
          </aside>
        ) : null}
      </div>
    </div>
  );
}

/** The chosen VIP is the URL's `vip`, else the file's first. */
function ReplayFor({ replay }: { replay: Replay }) {
  const [params] = useSearchParams();
  const vip =
    replay.vips.find((item) => item.key === params.get("vip")) ??
    replay.vips[0];
  return vip ? (
    <ReplayPage replay={replay} vip={vip} />
  ) : (
    <PageMessage title="Replay">
      No VIPs are tracked in this contest.
    </PageMessage>
  );
}

function ContestReplay() {
  const { contestId = "" } = useParams();
  const query = useReplay(contestId);
  const back = (
    <Link to="/my-contests" className="block underline">
      Back to My contests
    </Link>
  );

  if (query.isError) {
    return (
      <PageMessage title="Replay" tone="error">
        Could not load the replay.{" "}
        <Button
          type="button"
          variant="outline"
          onClick={() => void query.refetch()}
        >
          Try again
        </Button>
        {back}
      </PageMessage>
    );
  }
  if (!query.data) {
    return <PageMessage title="Replay">Loading the replay…</PageMessage>;
  }
  return query.data.replay ? (
    <ReplayFor key={contestId} replay={query.data.replay} />
  ) : (
    <PageMessage title="Replay">
      There is no replay for this contest.
      {back}
    </PageMessage>
  );
}

export default ContestReplay;
