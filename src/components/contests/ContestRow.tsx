import { ChevronRight, Clock, Play } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { LOOK_AGAIN_MS } from "../../hooks/useReplay";
import {
  vipSummary,
  type ContestItem,
  type UpcomingRow,
} from "../../lib/contestList";
import { phoneSportLabel } from "../../lib/phoneSports";
import Payout from "../Payout";
import { LiveDot } from "../phone/GameLine";
import PositionBar from "../PositionBar";
import { ReplayLink } from "../replay/ReplayLink";
import { MarginStrip } from "./MarginStrip";

const SIDE_LINK =
  "ml-[54px] inline-flex min-h-11 items-center gap-1 pr-3 text-[13px] font-semibold [--focus-offset:-2px]";

function Icon({ item }: { item: ContestItem }) {
  if (item.kind === "running") {
    return (
      <span className="mt-0.5 grid size-7 place-items-center rounded-full bg-secondary">
        <LiveDot still={item.progress?.stale ?? false} className="mr-0" />
      </span>
    );
  }
  if (item.kind === "upcoming") {
    return (
      <span className="mt-0.5 grid size-7 place-items-center rounded-full text-muted-foreground ring-1 ring-border ring-inset">
        <Clock aria-hidden="true" className="size-3.5" />
      </span>
    );
  }
  if (item.target !== "replay") return <span />;
  return (
    <span className="mt-0.5 grid size-7 place-items-center rounded-full bg-secondary">
      <Play aria-hidden="true" className="ml-0.5 size-3 fill-current" />
    </span>
  );
}

/** The user's rank and distance to the cash line, in words. */
function OwnLine({ item }: { item: ContestItem }) {
  const { mine } = item;
  if (!mine) return null;
  return (
    <>
      {mine.rankLabel === null ? null : (
        <>
          {" · "}
          {mine.fieldSize === null
            ? `rank ${mine.rankLabel}`
            : `${mine.rankLabel} of ${mine.fieldSize}`}
        </>
      )}
      {mine.distance ? (
        <>
          {" · "}
          <span
            className={
              mine.distance.kind === "below"
                ? "text-non-cashing"
                : "text-cashing"
            }
          >
            {mine.distance.label}
          </span>
        </>
      ) : null}
    </>
  );
}

/** An upcoming contest's start, where a contest with scores shows its margins. */
function StartTime({ time, note }: UpcomingRow) {
  return (
    <span className="text-right whitespace-nowrap">
      <span className="block text-[15px] leading-snug font-semibold tabular-nums">
        {time}
      </span>
      <span className="block text-[13px] text-muted-foreground tabular-nums">
        {note}
      </span>
    </span>
  );
}

/** What the right column shows: the start, the user's payout or the VIPs' margins. */
function Outcome({ item, own }: { item: ContestItem; own: boolean }) {
  if (item.upcoming) return <StartTime {...item.upcoming} />;
  if (own) {
    const cents = item.mine?.payoutCents;
    return cents === undefined ? (
      <span />
    ) : (
      <Payout
        cents={cents}
        zeroLabel="No payout"
        className={cn("text-right text-sm", cents ? "font-semibold" : "")}
      />
    );
  }
  return item.margins ? <MarginStrip margins={item.margins} /> : <span />;
}

/** Where the row leads, or null when there is nothing to open. */
function addressOf(item: ContestItem, search: string) {
  const id = encodeURIComponent(item.contestId);
  switch (item.target) {
    case "replay":
      return { pathname: `/my-contests/${id}/replay`, search };
    case "standings":
      return { pathname: `/my-contests/${id}`, search };
    case "live":
      // Without the id the live page may turn to the sport's other contest.
      return { pathname: `/live/${item.sport}`, search: `?contest=${id}` };
    case null:
      return null;
  }
}

/** `own` shows the user's result in place of the VIPs'. */
export function ContestRow({
  item,
  own,
  search,
}: {
  item: ContestItem;
  own: boolean;
  /** The list's query, so the page it opens can lead back to the same view. */
  search: string;
}) {
  const summary = item.upcoming?.vips ?? (own ? null : vipSummary(item));
  const mine = own ? item.mine : null;
  const address = addressOf(item, search);
  const body: ReactNode = (
    <>
      <Icon item={item} />
      <span className="min-w-0">
        <span className="block text-[15px] leading-snug font-semibold break-words">
          {item.name}
        </span>
        <span className="mt-0.5 block text-[13px] text-muted-foreground">
          {phoneSportLabel(item.sport)}
          {summary ? ` · ${summary}` : ""}
          {mine ? <OwnLine item={item} /> : null}
        </span>
        {item.progress?.line ? (
          <span className="block text-[13px] text-muted-foreground">
            {item.progress.line}
          </span>
        ) : null}
      </span>
      <Outcome item={item} own={own} />
      {mine?.position ? (
        <span className="col-start-2 col-end-4 pt-1">
          <PositionBar position={mine.position} />
        </span>
      ) : null}
    </>
  );
  const grid =
    "grid grid-cols-[28px_minmax(0,1fr)_auto] items-start gap-x-2.5 px-4 py-3";
  return (
    <li className="border-b">
      {address ? (
        <Link
          to={address}
          className={cn(grid, "[--focus-offset:-2px] hover:bg-muted/50")}
        >
          {body}
        </Link>
      ) : (
        <div className={grid}>{body}</div>
      )}
      {item.kind === "running" ||
      (item.kind === "finished" && item.target === "live") ? (
        <ReplayLink
          contestId={item.contestId}
          search={search}
          openLabel="Replay so far"
          keepAskingMs={item.kind === "running" ? LOOK_AGAIN_MS : false}
          className={SIDE_LINK}
        />
      ) : null}
      {own && item.target === "replay" && item.inResults ? (
        <Link
          to={{
            pathname: `/my-contests/${encodeURIComponent(item.contestId)}`,
            search,
          }}
          className={SIDE_LINK}
        >
          Final standings
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      ) : null}
    </li>
  );
}
