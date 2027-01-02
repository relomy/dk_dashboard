import { ChevronLeft } from "lucide-react";
import type { CSSProperties, RefObject } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { RankedEntry, Standing } from "../../lib/finish";
import { formatPoints } from "../../lib/format";
import { sportName } from "../../lib/sport";
import {
  formatContestDate,
  formatPayout,
  type FinishedContest,
} from "../../lib/recentResults";
import { marginText } from "./format";

const payTone = (cents: number | null) =>
  cents ? "text-cashing" : "text-muted-foreground";

/** "Dec 20 · NFL, top 160 of 367 paid", or the entry count when paid places are unknown. */
function factsOf({ startTime, sport, paidPlaces, entries }: FinishedContest) {
  const paid =
    paidPlaces === null
      ? `${entries.length} entries`
      : `top ${paidPlaces} of ${entries.length} paid`;
  return `${formatContestDate(startTime)} · ${sportName(sport)}, ${paid}`;
}

function BackLink({ to }: { to: string }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-9 items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
    >
      <ChevronLeft aria-hidden="true" className="size-3.5" />
      Contests
    </Link>
  );
}

/** The stacked layout's title row, above the result. */
export function Crumb({
  contest,
  back,
}: {
  contest: FinishedContest;
  back: string;
}) {
  return (
    <div className="flex min-h-10 items-center gap-2.5 px-4 text-[13px]">
      <BackLink to={back} />
      <h1 className="min-w-0 flex-1 truncate font-semibold">{contest.name}</h1>
      <span className="text-muted-foreground">
        {formatContestDate(contest.startTime)}
      </span>
      <Badge
        variant="secondary"
        className="rounded-md tracking-wider uppercase"
      >
        Final
      </Badge>
    </div>
  );
}

export function Title({
  contest,
  back,
}: {
  contest: FinishedContest;
  back: string;
}) {
  return (
    <div>
      <BackLink to={back} />
      <h1 className="text-xl font-semibold tracking-tight">{contest.name}</h1>
      <p className="text-muted-foreground">{factsOf(contest)}</p>
    </div>
  );
}

export function Counts({
  standing: { beat, tied, behind },
  stacked,
}: {
  standing: Standing;
  stacked: boolean;
}) {
  return (
    <p
      className={cn(
        "flex gap-4 text-[13px] whitespace-nowrap text-muted-foreground [&_b]:font-semibold [&_b]:text-foreground",
        stacked
          ? "col-span-2 mt-2 justify-between gap-2 border-t pt-1.5"
          : "mt-3",
      )}
    >
      <span>
        <b>{beat}</b> beat you
      </span>
      <span>
        <b>{tied}</b> tied with you
      </span>
      <span>
        You beat <b>{behind}</b>
      </span>
    </p>
  );
}

function MyEntries({
  mine,
  stacked,
  onShow,
}: {
  mine: RankedEntry[];
  stacked: boolean;
  onShow: (index: number) => void;
}) {
  return (
    <ul
      aria-label="Your entries"
      className={cn(
        "border-t",
        stacked
          ? "col-span-2 mt-1.5 max-h-40 overflow-y-auto"
          : "mt-2.5 max-h-56 w-72 overflow-y-auto",
      )}
    >
      {mine.map(({ index, entry, rankLabel, margin }) => (
        <li key={index}>
          <button
            type="button"
            onClick={() => onShow(index)}
            className="grid min-h-7 w-full grid-cols-[3.5rem_4.5rem_1fr_auto] items-center gap-1 text-left text-[13px] [--focus-offset:-2px] hover:bg-foreground/10"
          >
            <span>{rankLabel}</span>
            <span>{formatPoints(entry.points)}</span>
            <span
              className={cn(
                margin !== null &&
                  (margin >= 0 ? "text-cashing" : "text-non-cashing"),
              )}
            >
              {margin === null ? formatPoints(null) : marginText(margin)}
            </span>
            <span className={payTone(entry.payoutCents)}>
              {formatPayout(entry.payoutCents)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The user's result: cashed or missed, the margin, payout, rank and who finished around them. */
function Result({
  standing,
  fieldSize,
  stacked,
  onShow,
}: {
  standing: Standing;
  fieldSize: number;
  stacked: boolean;
  onShow: (index: number) => void;
}) {
  const [best] = standing.mine;
  if (!best) return null;
  const multi = standing.mine.length > 1;
  const cashed = best.cashed === true;
  const payoutTerm = multi
    ? `Payout, ${standing.mine.length} entries`
    : "Payout";
  return (
    <>
      <p
        className={cn(
          "flex items-center gap-1.5 font-semibold",
          cashed ? "text-cashing" : "text-non-cashing",
          stacked ? "col-span-2 text-sm" : "mt-5 text-base",
        )}
      >
        <svg
          aria-hidden="true"
          width="11"
          height="10"
          viewBox="0 0 11 10"
          className={cn(!cashed && "rotate-180")}
        >
          <path d="M5.5 0 11 10H0z" fill="currentColor" />
        </svg>
        {cashed ? "Cashed" : "Missed the cash"}
      </p>
      <p
        className={cn(
          "font-semibold tracking-tighter",
          stacked
            ? "col-start-1 row-start-2 text-[56px] leading-[58px]"
            : "-ml-1 text-[96px] leading-[92px]",
        )}
      >
        {best.margin === null ? formatPoints(null) : marginText(best.margin)}
      </p>
      <p
        className={cn(
          "text-muted-foreground",
          stacked ? "col-start-1 row-start-3 text-[13px]" : "text-[15px]",
        )}
      >
        {multi ? "best entry, " : ""}points {cashed ? "clear of" : "short of"}{" "}
        cash
      </p>
      <dl className={stacked ? "contents" : "mt-3 flex gap-7"}>
        <div className={cn(stacked && "col-start-2 row-start-2 text-right")}>
          <dt
            className={
              stacked ? "sr-only" : "text-[13px] text-muted-foreground"
            }
          >
            {payoutTerm}
          </dt>
          <dd
            className={cn(
              "font-semibold tracking-tight",
              payTone(standing.payoutCents),
              stacked ? "text-3xl leading-[50px]" : "text-2xl",
            )}
          >
            {formatPayout(standing.payoutCents)}
          </dd>
        </div>
        <div className={cn(stacked && "col-start-2 row-start-3 text-right")}>
          <dt
            className={
              stacked ? "sr-only" : "text-[13px] text-muted-foreground"
            }
          >
            Rank
          </dt>
          <dd
            className={cn(
              "font-semibold",
              stacked ? "text-[13px]" : "text-2xl tracking-tight",
            )}
          >
            {best.rankLabel} of {fieldSize}
          </dd>
        </div>
      </dl>
      <Counts standing={standing} stacked={stacked} />
      {multi ? (
        <MyEntries mine={standing.mine} stacked={stacked} onShow={onShow} />
      ) : null}
    </>
  );
}

/** What leads the page: the title and the user's result, or the cash line when they had no entry. */
export function Headline({
  ref,
  contest,
  standing,
  line,
  back,
  stacked,
  style,
  onShow,
}: {
  ref: RefObject<HTMLElement | null>;
  contest: FinishedContest;
  standing: Standing | null;
  line: number;
  back: string;
  stacked: boolean;
  style?: CSSProperties;
  onShow: (index: number) => void;
}) {
  return (
    <section
      ref={ref}
      aria-label={standing ? "Your result" : "Contest result"}
      className={
        stacked
          ? "grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-2 px-4 pt-0.5 pb-1.5"
          : "absolute z-[2]"
      }
      style={style}
    >
      {stacked ? null : <Title contest={contest} back={back} />}
      {standing ? (
        <Result
          standing={standing}
          fieldSize={contest.entries.length}
          stacked={stacked}
          onShow={onShow}
        />
      ) : (
        <div
          className={
            stacked
              ? "col-span-2 mt-1 flex flex-wrap items-baseline gap-x-2.5"
              : "mt-7"
          }
        >
          <p className="font-semibold text-cash-line">Cash line</p>
          <p
            className={cn(
              "font-semibold tracking-tight",
              stacked
                ? "text-[40px] leading-[48px]"
                : "text-[64px] leading-[70px]",
            )}
          >
            {formatPoints(line)}
          </p>
          <p
            className={cn(
              "text-muted-foreground",
              stacked ? "w-full text-[13px]" : "mt-2 text-[15px]",
            )}
          >
            You had no entry in this contest.
          </p>
        </div>
      )}
    </section>
  );
}
