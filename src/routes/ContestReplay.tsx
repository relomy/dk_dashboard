import { useMemo, useState, type ReactNode } from "react";
import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";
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
import { SaveGif } from "../components/replay/SaveGif";
import TopBarSlot from "../components/TopBarSlot";
import { useIsPhone, useMediaQuery } from "../hooks/useMediaQuery";
import { useReplay } from "../hooks/useReplay";
import { useReplayTime } from "../hooks/useReplayTime";
import { useSnapshotClock } from "../hooks/useSnapshotClock";
import { listSearch } from "../lib/listSearch";
import { squareCorners } from "../lib/panel";
import { isOpen, type Replay, type ReplayVip } from "../lib/replay";
import { replayPhase, type ReplayPhase } from "../lib/replayRunning";
import {
  replayFacts,
  replayGaps,
  replayPanel,
  startsLate,
  stepTime,
} from "../lib/replayView";
import { passedSeenMark, readSeenMark } from "../lib/shifts";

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
function Notes({ replay, phase }: { replay: Replay; phase: ReplayPhase }) {
  const gaps = replayGaps(replay);
  const late = startsLate(replay);
  const whole = phase === "final" || phase === "running";
  if (whole && !late && gaps.length === 0) return null;
  const end = stepTime(replay, replay.steps.length - 1);
  return (
    <div className="pt-3 text-[13px] text-muted-foreground max-md:px-1 md:px-7">
      {late ? (
        <p>
          This replay starts at {stepTime(replay, 0)}, after the contest began.
        </p>
      ) : null}
      {phase === "stopped" ? <p>Updates stopped at {end}.</p> : null}
      {phase === "partial" ? (
        <p>This replay stops at {end}, before the contest ended.</p>
      ) : null}
      {gaps.map(({ before, after }) => (
        <p key={after}>
          No snapshots between {stepTime(replay, before)} and{" "}
          {stepTime(replay, after)}. Nothing is drawn for that stretch.
        </p>
      ))}
    </div>
  );
}

/** Live while it runs, Final once it has finished; neither when the updates stopped short. */
function PhaseTag({ phase }: { phase: ReplayPhase }) {
  if (phase === "running") {
    return (
      <span className="flex shrink-0 items-center gap-1.5">
        <i
          aria-hidden="true"
          className="size-2 rounded-full bg-status-fresh motion-safe:animate-pulse"
        />
        Live
      </span>
    );
  }
  return phase === "final" ? (
    <span className="shrink-0 rounded-sm bg-muted px-1.5 py-0.5 text-xs font-semibold tracking-widest text-foreground uppercase">
      Final
    </span>
  ) : null;
}

function ReplayPage({ replay, vip }: { replay: Replay; vip: ReplayVip }) {
  const isPhone = useIsPhone();
  const wide = useMediaQuery("(min-width: 1280px)");
  const holds = useMemo(() => vip.turningPoints.map((tp) => tp.step), [vip]);
  const time = useReplayTime(replay, holds);
  const step = time.step ?? replay.steps.length - 1;
  const index = replay.vips.indexOf(vip);
  const now = useSnapshotClock();
  const phase = replayPhase(replay, now);
  const running = phase === "running";
  // Read once, so the line doesn't move while the page is open. The page never writes the mark.
  const [stored] = useState(() =>
    readSeenMark(replay.sport, {
      name: replay.contestName,
      startTime: replay.startTime,
    }),
  );
  // A Shifts link passes the mark from before that visit; it wins over the stored one.
  const mark = passedSeenMark(useLocation().state) ?? stored;
  const seenAt = isOpen(replay) && mark !== null ? Date.parse(mark) : null;
  const [params] = useSearchParams();
  const fromLive = params.get("from") === "live";
  const back = fromLive
    ? {
        to: `/live/${replay.sport}?${new URLSearchParams({ view: "vips", vip: vip.key }).toString()}`,
        label: "Live",
      }
    : { to: `/contests${listSearch(params)}`, label: "Contests" };
  const hrefFor = (item: ReplayVip) => {
    const search = new URLSearchParams(listSearch(params));
    search.set("vip", item.key);
    if (fromLive) search.set("from", "live");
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
      seenAt={seenAt}
    />
  );
  return (
    <div>
      <h1 className="sr-only">Replay: {replay.contestName}</h1>
      <TopBarSlot>
        <span className="hidden min-w-0 items-center gap-3 text-muted-foreground md:flex">
          {fromLive ? (
            <Link to={back.to} className="shrink-0">
              ‹ {back.label}
            </Link>
          ) : null}
          {/* A running contest has no final standings to link to. */}
          {isOpen(replay) ? (
            <span className="max-w-md truncate">{contestLine(replay)}</span>
          ) : (
            <Link
              to={`/my-contests/${replay.contestId}${listSearch(params)}`}
              className="max-w-md truncate"
            >
              {contestLine(replay)}
            </Link>
          )}
          <PhaseTag phase={phase} />
        </span>
      </TopBarSlot>
      {isPhone ? (
        <p className="flex h-10 items-center gap-2.5 px-4 text-[13px] text-muted-foreground">
          <Link to={back.to} className="shrink-0">
            ‹ {back.label}
          </Link>
          <b className="truncate font-semibold text-foreground">
            {replay.contestName}
          </b>
          <span className="ml-auto flex shrink-0 items-center gap-2">
            {running ? null : weekday(replay.startTime)}
            <PhaseTag phase={phase} />
          </span>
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
            time={
              running && time.step === null ? "Now" : stepTime(replay, step)
            }
            still={time.busy}
          >
            <ReplayChart
              replay={replay}
              vip={vip}
              time={time}
              running={running}
              seenAt={seenAt}
            />
            <Transport
              replay={replay}
              vip={vip}
              step={time.step}
              playing={time.playing}
              onToggle={time.togglePlay}
              running={running}
              onLive={() => time.seek(replay.steps.length - 1)}
            />
          </Panel>
          {phase === "final" ? <SaveGif replay={replay} vip={vip} /> : null}
          <Notes replay={replay} phase={phase} />
          <FactsStrip facts={replayFacts(replay, vip)} />
          {wide ? null : <div className={LINEUP_COLUMN}>{turningPoints}</div>}
          <Lineup
            replay={replay}
            vip={vip}
            step={time.step}
            running={running}
          />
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
function ReplayFor({ replay, back }: { replay: Replay; back: ReactNode }) {
  const [params] = useSearchParams();
  const vip =
    replay.vips.find((item) => item.key === params.get("vip")) ??
    replay.vips[0];
  return vip ? (
    <ReplayPage replay={replay} vip={vip} />
  ) : (
    <PageMessage title="Replay">
      No VIPs are tracked in this contest.
      {back}
    </PageMessage>
  );
}

function ContestReplay() {
  const { contestId = "" } = useParams();
  const query = useReplay(contestId);
  const [params] = useSearchParams();
  const back =
    params.get("from") === "live" ? (
      <Link to="/" className="block underline">
        Back to Live
      </Link>
    ) : (
      <Link to={`/contests${listSearch(params)}`} className="block underline">
        Back to Contests
      </Link>
    );

  // A failed refresh keeps what is on screen.
  if (query.isError && !query.data) {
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
    <ReplayFor key={contestId} replay={query.data.replay} back={back} />
  ) : (
    <PageMessage title="Replay">
      There is no replay for this contest.
      {back}
    </PageMessage>
  );
}

export default ContestReplay;
