import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { formatPayout } from "../../lib/recentResults";
import type { LaneLayout, StageLayout } from "../../lib/finish";
import { formatPoints } from "../../lib/format";
import { EntryMark, YouBadge, type Mark } from "./EntryMark";
import { marginText } from "./format";

export interface LaneProps {
  lane: LaneLayout;
  layout: StageLayout;
  width: number;
  stacked: boolean;
  payouts: boolean;
  picked: boolean;
  mark: Mark;
}

/** The line from the cash line, with its dot, its break and the user's thick bar. */
function Line({ lane, layout, stacked }: LaneProps) {
  const { row, length, delay, duration } = lane;
  const { lineX, broken } = layout;
  const below = !row.cashed;
  const end = below ? lineX - length : lineX + length;
  // A segment from `from` to `to` pixels out from the cash line.
  const segment = (from: number, to: number) => (
    <span
      className={cn(
        "absolute bg-(--k)",
        row.mine ? "inset-y-0" : "inset-y-1 opacity-55",
      )}
      style={{
        left: below ? length - to : from,
        width: Math.max(0, to - from),
      }}
    />
  );
  const size = row.best
    ? stacked
      ? "h-7"
      : "h-[34px]"
    : row.mine
      ? "h-3.5"
      : "h-2.5";
  const round = below
    ? row.best
      ? "rounded-l-md"
      : "rounded-l"
    : row.best
      ? "rounded-r-md"
      : "rounded-r";
  return (
    <span
      aria-hidden="true"
      style={
        {
          "--dx": `${below ? length : -length}px`,
          "--dl": `${delay}ms`,
          "--dur": `${duration}ms`,
        } as CSSProperties
      }
    >
      <span
        className={cn(
          "finish-grow absolute top-1/2 -translate-y-1/2 overflow-hidden",
          size,
          row.mine && round,
        )}
        style={{ left: below ? end : lineX, width: length }}
      >
        <span className="finish-counter absolute inset-0">
          {broken && row.margin !== null ? (
            <>
              {segment(0, broken.first)}
              {segment(broken.first + broken.gap, length)}
              <span
                className={cn(
                  "finish-break absolute inset-y-0 w-0",
                  row.mine && "finish-break-mine",
                )}
                style={{
                  left: below
                    ? length - broken.first - broken.gap / 2
                    : broken.first + broken.gap / 2,
                }}
              />
            </>
          ) : (
            segment(0, length)
          )}
          {row.mine ? (
            <span className="finish-flash absolute inset-0 bg-foreground opacity-0" />
          ) : null}
        </span>
      </span>
      {row.mine || row.margin === null ? null : (
        <span
          className="finish-dot absolute top-1/2 size-2 -translate-1/2 rounded-full bg-(--k)"
          style={{ left: end }}
        />
      )}
    </span>
  );
}

const marginOf = (margin: number | null) =>
  margin === null ? formatPoints(null) : marginText(margin);

/** Which side of the line a row is on, for those who can't see its colour or place. */
const sideText = (cashed: boolean) =>
  cashed ? ", cashed" : ", missed the cash";

const nameOf = ({ lane: { row } }: LaneProps) =>
  row.name ?? `${row.size} ${row.others ? "others" : "entries"}`;

/** One column: the rank at the edge, the name across the line from its length. */
function StackedText(props: LaneProps) {
  const { lane, layout, width, payouts, mark } = props;
  const { row, length } = lane;
  const { lineX } = layout;
  const below = !row.cashed;
  const end = below ? lineX - length : lineX + length;
  return (
    <>
      <span
        className={cn(
          "absolute top-1/2 left-3 -translate-y-1/2 text-xs text-muted-foreground",
          row.mine && "font-semibold text-foreground",
        )}
      >
        {row.rankLabel}
      </span>
      <span
        className={cn(
          "absolute top-1/2 flex -translate-y-1/2 items-center gap-1.5 font-medium",
          row.mine && "font-semibold",
          row.best && "text-base tracking-tight",
        )}
        style={
          below
            ? { left: lineX + 10, maxWidth: width - lineX - 18 }
            : { right: width - lineX + 10, maxWidth: lineX - 56 }
        }
      >
        <EntryMark
          mark={mark}
          name={nameOf(props)}
          className="size-[17px] text-[7px]"
        />
        <span className="truncate">{nameOf(props)}</span>
      </span>
      <span
        className={cn(
          "absolute top-1/2 flex -translate-y-1/2 gap-1.5 text-xs text-muted-foreground",
          row.mine && "font-semibold text-foreground",
          row.best && "text-[13px]",
        )}
        style={below ? { right: width - end + 8 } : { left: end + 8 }}
      >
        {payouts && below ? <Pay cents={row.payoutCents} /> : null}
        <span>{marginOf(row.margin)}</span>
        {payouts && !below ? <Pay cents={row.payoutCents} /> : null}
      </span>
    </>
  );
}

function Pay({ cents }: { cents: number | null }) {
  return (
    <span className={cn("font-normal", cents && "text-cashing")}>
      {formatPayout(cents)}
    </span>
  );
}

/** Beside the result: everything about a row sits past the end of its line. */
function WideText(props: LaneProps) {
  const { lane, layout, width, payouts, mark } = props;
  const { row, length } = lane;
  const { lineX } = layout;
  const below = !row.cashed;
  const end = below ? lineX - length : lineX + length;
  return (
    <span
      className={cn(
        "absolute top-1/2 flex -translate-y-1/2 items-center gap-2 font-medium",
        row.mine && "font-semibold",
        row.best && "text-2xl tracking-tight",
      )}
      style={below ? { right: width - end + 12 } : { left: end + 12 }}
    >
      <span
        className={cn(
          "text-[13px] font-normal tracking-normal text-muted-foreground",
          row.best && "text-[15px] text-foreground",
        )}
      >
        {row.rankLabel}
      </span>
      <EntryMark mark={mark} name={nameOf(props)} className="size-5" />
      <span
        className={cn(
          "truncate",
          row.best
            ? "max-w-[250px]"
            : payouts
              ? "max-w-[200px]"
              : "max-w-[230px]",
        )}
      >
        {nameOf(props)}
      </span>
      {row.mine ? <YouBadge className="tracking-normal" /> : null}
      {row.best && !payouts ? (
        <span className="sr-only">{marginOf(row.margin)}</span>
      ) : (
        <span className="text-[13px] font-normal tracking-normal text-muted-foreground">
          {marginOf(row.margin)}
        </span>
      )}
      {payouts ? (
        <span className="text-[13px] tracking-normal text-muted-foreground">
          <Pay cents={row.payoutCents} />
        </span>
      ) : null}
    </span>
  );
}

/** One row of the picture. */
export function Lane(props: LaneProps) {
  const { lane, stacked, picked } = props;
  const { row, top, height } = lane;
  return (
    <li
      aria-current={picked ? "true" : undefined}
      data-mine={row.mine ? "true" : undefined}
      className={cn(
        "absolute inset-x-0 text-sm whitespace-nowrap",
        stacked && "text-[13.5px]",
        stacked && row.mine && "bg-foreground/10",
        picked && "bg-foreground/10",
      )}
      style={
        {
          top,
          height,
          "--k": `var(${row.cashed ? "--cashing" : "--non-cashing"})`,
        } as CSSProperties
      }
    >
      <Line {...props} />
      {stacked ? <StackedText {...props} /> : <WideText {...props} />}
      <span className="sr-only">{sideText(row.cashed)}</span>
    </li>
  );
}
