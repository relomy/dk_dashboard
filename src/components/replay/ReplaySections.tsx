import { Pause, Play } from "lucide-react";
import { Fragment, useRef } from "react";
import { cn } from "@/lib/utils";
import { formatRank } from "../../lib/format";
import { marginWord, moodOf, toneOf } from "../../lib/panel";
import { isOpen, type Replay, type ReplayVip } from "../../lib/replay";
import { replayLineup } from "../../lib/replayLineup";
import {
  marginAt,
  replayCaption,
  stepTime,
  timeLabel,
  timeParts,
  turningText,
} from "../../lib/replayView";
import { VipAvatar } from "../live/atoms";
import { FocusTabs } from "../live/FocusTabs";
import { LineupRow } from "../live/LineupRow";
import { LINEUP_COLUMN, PANEL_MOOD, TONE_TEXT } from "../live/presentation";
import ViewLink from "../live/ViewLink";

const marginTone = (margin: number) =>
  TONE_TEXT[toneOf({ kind: "margin", margin })];

interface VipListProps {
  replay: Replay;
  vip: ReplayVip;
  step: number;
  /** The `search` of a link to a VIP, keeping the time. */
  hrefFor: (vip: ReplayVip) => string;
}

/** A VIP's margin at the chosen time, as the tabs and rail word it. */
function standing(replay: Replay, vip: ReplayVip, step: number) {
  const margin = marginAt(replay, vip, step);
  const position =
    margin === null
      ? ({ kind: "no-score" } as const)
      : ({ kind: "margin", margin } as const);
  return {
    word: margin === null ? "No score" : marginWord(margin),
    tone: toneOf(position),
    mood: moodOf(position),
  };
}

/** The phone's tabs for switching between VIPs. */
export function ReplayTabs({ replay, vip, step, hrefFor }: VipListProps) {
  return (
    <FocusTabs
      label="VIPs"
      activeKey={vip.key}
      tabs={replay.vips.map((item, index) => ({
        key: item.key,
        search: hrefFor(item),
        lead: (
          <VipAvatar
            name={item.name}
            index={index}
            className="size-6.5 rounded-full text-[10px] max-[379px]:size-6"
          />
        ),
        title: (
          <span className="text-[13px] max-[379px]:text-[12.5px]">
            {item.name}
          </span>
        ),
        ...standing(replay, item, step),
      }))}
    />
  );
}

/** The tablet and desktop rail of VIPs. */
export function ReplayRail({ replay, vip, step, hrefFor }: VipListProps) {
  return (
    <nav
      aria-label="VIPs"
      className="flex min-w-0 flex-col pt-4 pb-6 pl-3 xl:overflow-y-auto"
    >
      <h2 className="px-3 pb-1.5 text-[13px] font-medium text-muted-foreground">
        VIPs
      </h2>
      {replay.vips.map((item, index) => {
        const active = item.key === vip.key;
        const { word, tone, mood } = standing(replay, item, step);
        return (
          <ViewLink
            key={item.key}
            search={hrefFor(item)}
            active={active}
            variant="rail"
            className={active ? PANEL_MOOD[mood] : undefined}
          >
            <VipAvatar
              name={item.name}
              index={index}
              className="size-[26px] rounded-full text-[10px]"
            />
            <span className="min-w-0 flex-1 leading-[17px]">
              <span className="block font-[550] break-words">{item.name}</span>
              <span
                className={cn(
                  "block text-xs",
                  active ? "text-(--panel-dim)" : "text-muted-foreground",
                )}
              >
                {formatRank(item.rank[step] ?? null)}
              </span>
            </span>
            <span
              className={cn(
                "shrink-0 text-[13px] font-semibold",
                TONE_TEXT[tone],
              )}
            >
              {word}
            </span>
          </ViewLink>
        );
      })}
    </nav>
  );
}

/** The play button, and what has just happened beside it. */
export function Transport({
  replay,
  vip,
  step,
  playing,
  onToggle,
  running,
  onLive,
}: {
  replay: Replay;
  vip: ReplayVip;
  step: number | null;
  playing: boolean;
  onToggle: () => void;
  running: boolean;
  /** Returns to the latest update, from an earlier time of a running contest. */
  onLive: () => void;
}) {
  const play = useRef<HTMLButtonElement>(null);
  const { title, detail } = replayCaption(replay, vip, step, running);
  const Icon = playing ? Pause : Play;
  return (
    <div className="mt-3 flex items-center gap-3">
      <button
        ref={play}
        type="button"
        aria-label={playing ? "Pause" : "Play"}
        onClick={onToggle}
        className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background"
      >
        <Icon aria-hidden="true" className="size-[18px] fill-current" />
      </button>
      <p className="flex min-h-10 min-w-0 flex-1 flex-col justify-center">
        <b className="block truncate text-[15px] leading-5 font-semibold">
          {title}
        </b>
        {detail ? (
          <small className="block truncate text-[13px] leading-5 text-(--panel-dim)">
            {detail}
          </small>
        ) : null}
      </p>
      {running && step !== null ? (
        <button
          type="button"
          onClick={() => {
            onLive();
            // This button goes away, so focus moves to the one that stays.
            play.current?.focus();
          }}
          className="h-11 shrink-0 rounded-full bg-foreground/10 px-4 text-[13px] font-semibold whitespace-nowrap"
        >
          Back to live
        </button>
      ) : null}
    </div>
  );
}

export function TurningPoints({
  replay,
  vip,
  step,
  onSeek,
  seenAt,
}: {
  replay: Replay;
  vip: ReplayVip;
  /** Null at rest, when none is the current one. */
  step: number | null;
  onSeek: (step: number) => void;
  /** When the user last looked, which splits the list; null leaves it whole. */
  seenAt: number | null;
}) {
  // A running contest lists the newest first; a finished one reads from the start.
  const newestFirst = isOpen(replay);
  const points = newestFirst
    ? [...vip.turningPoints].reverse()
    : vip.turningPoints;
  const at = (point: (typeof points)[number]) =>
    Date.parse(replay.steps[point.step]?.at ?? "");
  const first = Date.parse(replay.steps[0]?.at ?? "");
  const last = Date.parse(replay.steps.at(-1)?.at ?? "");
  const marked =
    seenAt !== null && points.length > 0 && seenAt >= first && seenAt <= last;
  // Before the first point on the far side of the mark, or after them all.
  const found = marked
    ? points.findIndex((point) =>
        newestFirst ? at(point) <= seenAt : at(point) > seenAt,
      )
    : -1;
  const divider = found === -1 ? points.length : found;
  const mark = marked ? (
    <li className="border-b px-4 py-2 text-xs font-semibold text-muted-foreground md:px-0">
      You last looked at {timeLabel(replay, new Date(seenAt).toISOString())}
    </li>
  ) : null;
  return (
    <section aria-label="Turning points">
      <div className="px-4 pt-5 pb-1.5 md:px-7 xl:px-0 xl:pt-0">
        <h2 className="text-lg font-semibold tracking-tight">Turning points</h2>
        <p className="text-[13px] text-muted-foreground">
          {vip.turningPoints.length > 0
            ? "Tap one to go to that moment"
            : "None: no crossing that held and no sudden swing"}
        </p>
      </div>
      <ol className="md:mx-7 xl:mx-0">
        {points.map((point, index) => {
          const { title, detail, margin } = turningText(replay, point);
          const iso = replay.steps[point.step]?.at ?? "";
          const { day, clock } = timeParts(replay, iso);
          return (
            <Fragment key={replay.steps[point.step]?.at}>
              {index === divider ? mark : null}
              <li className="border-b">
                <button
                  type="button"
                  aria-current={step === point.step ? "true" : undefined}
                  onClick={() => onSeek(point.step)}
                  className="grid w-full grid-cols-[62px_minmax(0,1fr)_auto] items-baseline gap-2.5 px-4 py-[11px] text-left [--focus-offset:-2px] aria-[current]:bg-foreground/10 md:px-0 xl:grid-cols-[58px_minmax(0,1fr)_auto] xl:gap-2 xl:px-0"
                >
                  <time
                    dateTime={iso}
                    className="text-[13px] whitespace-nowrap text-muted-foreground"
                  >
                    {/* The weekday sits above: beside the time it overruns the column. */}
                    {day === null ? null : (
                      <span className="block">{day} </span>
                    )}
                    {clock}
                  </time>
                  <span>
                    <b className="block text-[15px] leading-5 font-semibold xl:text-sm">
                      {title}
                    </b>
                    {detail === null ? null : (
                      <small className="block text-[13px] leading-[18px] text-muted-foreground">
                        {detail}
                      </small>
                    )}
                  </span>
                  <span
                    className={cn("text-sm font-semibold", marginTone(margin))}
                  >
                    {marginWord(margin)}
                  </span>
                </button>
              </li>
            </Fragment>
          );
        })}
        {divider === points.length ? mark : null}
      </ol>
    </section>
  );
}

export function Lineup({
  replay,
  vip,
  step,
  running,
}: {
  replay: Replay;
  vip: ReplayVip;
  /** Null at rest, at the end. */
  step: number | null;
  running: boolean;
}) {
  const last = replay.steps.length - 1;
  const rows = replayLineup(replay, vip, step ?? last);
  const final = step === null && replay.endsFinal;
  return (
    <section aria-label="Lineup" className={LINEUP_COLUMN}>
      <div className="flex items-baseline gap-2 px-4 pt-5 pb-1 md:px-7">
        <h2 className="text-lg font-semibold tracking-tight">Lineup</h2>
        <p className="text-[13px] text-muted-foreground">
          {final
            ? "final"
            : running && step === null
              ? "now"
              : `at ${stepTime(replay, step ?? last)}`}
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 text-sm text-muted-foreground md:px-7">
          No lineup for {vip.name} at this time.
        </p>
      ) : (
        <ul className="md:px-3">
          {rows.map((row) => (
            <LineupRow key={row.id} row={row} />
          ))}
        </ul>
      )}
    </section>
  );
}
