import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { startPhrase, timeOfDay, timeUntil } from "../../lib/dayWords";
import type { UpcomingContest } from "../../lib/liveDay";
import { isSnapshotOld } from "../../lib/snapshotStatus";
import { VipAvatar } from "./atoms";

/** The VIPs seen entered. An unread list says nothing, and an incomplete empty one can't say nobody entered. */
function EnteredVips({
  contest,
  now,
}: {
  contest: UpcomingContest;
  now: number;
}) {
  const { vips, vips_checked_at: checkedAt, vips_complete: complete } = contest;
  const none = complete ? "No VIPs entered. " : "No VIPs found yet. ";
  const caveat =
    vips.length === 0 ? ". The check was incomplete" : ". There may be more";
  return (
    <div className="mt-3 space-y-2">
      {vips.length > 0 ? (
        <ul
          aria-label="VIPs entered"
          className="flex flex-wrap gap-x-4 gap-y-2"
        >
          {vips.map((name, index) => (
            <li key={name} className="flex items-center gap-1.5 text-sm">
              <VipAvatar
                name={name}
                index={index}
                className="size-6 rounded-full text-[9px]"
              />
              {name}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-xs text-muted-foreground">
        {checkedAt ? (
          <>
            {vips.length === 0 ? none : null}
            VIPs last checked{" "}
            <time dateTime={checkedAt}>{timeOfDay(checkedAt, now)}</time>
            {complete ? null : caveat}
          </>
        ) : (
          "VIPs not checked yet"
        )}
      </p>
    </div>
  );
}

/** A contest with no live data: the countdown before its start, then the wait for first scores. */
export function UpcomingView({
  contest,
  snapshotAt,
  now,
}: {
  contest: UpcomingContest;
  snapshotAt: string;
  now: number;
}) {
  const until = timeUntil(contest.start_time, now);
  // The feed publishes every run while a contest is ahead, so an old snapshot means it stalled.
  const stale = isSnapshotOld(snapshotAt, now);
  return (
    <div className="mx-auto max-w-md">
      <section
        aria-label="Upcoming contest"
        className="bg-card px-4 py-5 md:mt-5 md:rounded-xl md:px-6"
      >
        <span className="rounded-sm bg-foreground px-1.5 py-0.5 text-xs font-semibold tracking-widest text-background uppercase">
          {until ? "Upcoming" : "Started"}
        </span>
        {stale ? (
          <p role="status" className="mt-3 text-xs text-status-stale">
            Stale data. Last update {timeOfDay(snapshotAt, now)}.
          </p>
        ) : null}
        {until ? (
          <>
            <p className="mt-3 text-5xl leading-tight font-bold tracking-tight tabular-nums">
              {until}
            </p>
            <p className="text-sm text-muted-foreground">
              until start, {startPhrase(contest.start_time, now)}
            </p>
          </>
        ) : (
          <>
            <p className="mt-3 text-2xl leading-tight font-bold tracking-tight">
              Waiting for first scores
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Started {timeOfDay(contest.start_time, now)}.
              {stale ? null : " This page updates by itself."}
            </p>
          </>
        )}
        <h2 className="mt-4 text-lg leading-snug font-semibold">
          {contest.name}
        </h2>
        <EnteredVips contest={contest} now={now} />
        {contest.draftkings_url.startsWith("https://") ? (
          <Button asChild className="mt-4 h-11 w-full">
            <a href={contest.draftkings_url} target="_blank" rel="noreferrer">
              DraftKings
              <ExternalLink aria-hidden="true" className="size-4" />
            </a>
          </Button>
        ) : null}
      </section>
      <p className="px-4 py-4 text-center text-xs text-muted-foreground">
        Players, VIPs, Trains and Leverage open once scores arrive.
      </p>
    </div>
  );
}
