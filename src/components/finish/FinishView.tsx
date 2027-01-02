import { ChevronDown } from "lucide-react";
import { useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useFinishPicture } from "../../hooks/useFinishPicture";
import { useLoadAnimation } from "../../hooks/useLoadAnimation";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { useOnScreen } from "../../hooks/useOnScreen";
import {
  pictureHeight,
  standingOf,
  type RankedEntry,
  type StageLayout,
} from "../../lib/finish";
import { formatPoints } from "../../lib/format";
import { formatPayout, type FinishedContest } from "../../lib/recentResults";
import type { Replay } from "../../lib/replay";
import type { Mark } from "./EntryMark";
import { FindName } from "./FindName";
import { Crumb, Headline } from "./Headline";
import { markFrom } from "./markFrom";
import { Picture } from "./Picture";
import { ReplaySlate } from "./ReplaySlate";
import { StandingsTable } from "./StandingsTable";

/** Below this width the result sits above the picture. */
const STACKED = "(max-width: 979.98px)";

/** Where the result sits beside the picture: left of the line, or right of it when no row is above. */
function headlinePlace(
  layout: StageLayout | null,
  width: number,
): CSSProperties {
  if (!layout || layout.anyCashed) {
    const lineX = layout?.lineX ?? Math.round(width * 0.445);
    return { top: 10, left: 32, width: Math.min(500, lineX - 64) };
  }
  return { top: 26, right: 32, width: width - layout.lineX - 72 };
}

function scrollTo(el: HTMLElement | null) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el?.scrollIntoView?.({
    block: "start",
    behavior: reduce ? "auto" : "smooth",
  });
}

/** The bar that offers the way back once the picture has scrolled away. */
function MyEntryBar({
  entry,
  onJump,
}: {
  entry: RankedEntry;
  onJump: () => void;
}) {
  return (
    <div className="fixed inset-x-3 bottom-3 z-20 mx-auto flex h-13 max-w-md items-center justify-between gap-3 rounded-full bg-popover pr-1.5 pl-5 text-sm shadow-lg ring-1 ring-foreground/10">
      <span>
        <b>{entry.rankLabel}</b> · {formatPoints(entry.entry.points)} ·{" "}
        <span
          className={
            entry.entry.payoutCents ? "text-cashing" : "text-muted-foreground"
          }
        >
          {formatPayout(entry.entry.payoutCents)}
        </span>
      </span>
      <Button type="button" className="h-10 rounded-full px-4" onClick={onJump}>
        Jump to my entry
      </Button>
    </div>
  );
}

/** Final standings for a contest with a cash line: the result, the picture around it and every entry. */
export function FinishView({
  contest,
  username,
  line,
  replay,
  back,
  search,
}: {
  contest: FinishedContest;
  username: string;
  line: number;
  replay: Replay | null;
  /** Where "Contests" leads, and the query the replay link carries. */
  back: string;
  search: string;
}) {
  const stacked = useMediaQuery(STACKED);
  const [query, setQuery] = useState("");
  const section = useRef<HTMLElement | null>(null);
  const stage = useRef<HTMLDivElement | null>(null);
  const headline = useRef<HTMLElement | null>(null);
  const table = useRef<HTMLHeadingElement | null>(null);
  const onScreen = useOnScreen(stage);
  const animation = useLoadAnimation();
  const picture = useFinishPicture({
    contest,
    username,
    stacked,
    replay: replay !== null,
    stage,
    headline,
  });
  const { layout, shown, measure } = picture;
  const standing = standingOf(contest, username);
  const best = standing?.mine[0];
  const markOf = markFrom(replay, username);
  const markRow = (indexes: number[], name: string | null): Mark => {
    const entry = contest.entries[indexes[0] ?? -1];
    return name !== null && entry ? markOf(entry) : null;
  };

  const show = (index: number) => {
    animation.stop();
    picture.show(index);
    if (stacked) scrollTo(section.current);
  };
  const jump = () => {
    animation.stop();
    setQuery("");
    picture.home();
    scrollTo(section.current);
  };

  const toolsLeft = layout !== null && layout.anyCashed && !layout.anyMissed;
  const tools = (
    <div
      className={
        stacked
          ? "flex flex-col gap-2.5 px-4 pt-2 pb-1"
          : cn(
              "absolute bottom-5 z-[3] grid max-w-[calc(100%-4rem)] gap-3.5",
              toolsLeft ? "left-8 w-[min(440px,38%)]" : "right-8 w-[440px]",
            )
      }
    >
      {stacked && !replay ? null : (
        <div className="flex items-center justify-between gap-2">
          {replay ? (
            <ReplaySlate
              replay={replay}
              contestId={contest.contestId}
              search={search}
            />
          ) : (
            <span />
          )}
          {stacked ? null : (
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => {
                scrollTo(table.current);
                table.current?.focus({ preventScroll: true });
              }}
            >
              All {contest.entries.length} entries
              <ChevronDown aria-hidden="true" />
            </Button>
          )}
        </div>
      )}
      <div className="flex gap-2">
        <FindName
          contest={contest}
          query={query}
          below={stacked}
          onQuery={(next) => {
            animation.stop();
            setQuery(next);
          }}
          onPick={(index, name) => {
            setQuery(name);
            show(index);
          }}
        />
        {best ? (
          <Button
            type="button"
            variant="outline"
            className={stacked ? "h-11" : "h-9"}
            onClick={jump}
          >
            My entry
          </Button>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className={cn("w-full", best && "pb-20")}>
      {stacked ? <Crumb contest={contest} back={back} /> : null}
      <section
        ref={section}
        aria-label="The finish"
        className={cn(
          "scroll-mt-[var(--app-header-height,3.5rem)]",
          !stacked && "relative overflow-hidden border-b",
        )}
        style={
          stacked
            ? undefined
            : {
                height: measure
                  ? pictureHeight({ ...measure, stacked, replay: false })
                  : 740,
              }
        }
      >
        <Headline
          ref={headline}
          contest={contest}
          standing={standing}
          line={line}
          back={back}
          stacked={stacked}
          style={
            stacked ? undefined : headlinePlace(layout, measure?.width ?? 1200)
          }
          onShow={show}
        />
        <Picture
          ref={stage}
          shown={shown ?? { start: 0, rows: [], above: 0, below: 0 }}
          layout={layout}
          width={measure?.width ?? 0}
          stacked={stacked}
          payouts={picture.payouts}
          line={line}
          highest={contest.entries[0]?.points ?? null}
          picked={picture.picked}
          animate={animation.playing}
          markOf={markRow}
          onPage={(start) => {
            animation.stop();
            picture.page(start);
          }}
        />
        {tools}
      </section>
      <section className="mx-auto w-full max-w-4xl px-2 py-6 sm:px-6">
        <h2
          ref={table}
          tabIndex={-1}
          className="mb-2 scroll-mt-16 px-2 text-xl font-semibold tracking-tight"
        >
          All {contest.entries.length} entries
        </h2>
        <StandingsTable contest={contest} username={username} markOf={markOf} />
      </section>
      {best && !onScreen ? <MyEntryBar entry={best} onJump={jump} /> : null}
    </div>
  );
}
