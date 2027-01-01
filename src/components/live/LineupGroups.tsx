import { Fragment, useId, useState } from "react";
import { cn } from "@/lib/utils";
import {
  lineupView,
  type LineupRow as Row,
  type LineupRowGroup,
  type LineupView,
} from "../../lib/lineupRows";
import type { LiveLineupPlayer } from "../../lib/liveModel";
import type { ContestState } from "../../lib/types";
import { PositionChip } from "./cardAtoms";
import { LineupRow, OWN_WIDTH, VALUE_WIDTH } from "./LineupRow";
import { SortChevrons } from "./rowIcons";
import { useGlide } from "./useGlide";
import { LINEUP_COLUMN } from "./presentation";

/*
 * From tablets up, a centre column at least 680px wide sets Playing now and Final beside Yet to play,
 * about 1.75 to 1 with the narrow column never under 280px. Narrower, the groups stack.
 */
const SPLIT =
  "md:@min-[680px]:grid md:@min-[680px]:grid-cols-[minmax(0,1.75fr)_minmax(280px,1fr)] md:@min-[680px]:grid-rows-[auto_auto_1fr] md:@min-[680px]:items-start md:@min-[680px]:gap-x-4";
const WIDE_COLUMN = "md:@min-[680px]:col-start-1";
/** The narrow column's heading is as tall as the wide one with its column header, so rows line up. */
const NARROW_COLUMN =
  "md:@min-[680px]:col-start-2 md:@min-[680px]:row-span-3 md:@min-[680px]:row-start-1 md:@min-[680px]:mt-0";

/** Most points first; rows without a score keep their lineup order after them, locked slots last. */
function byPoints(rows: Row[]): Row[] {
  const figure = (row: Row) => row.sortPoints ?? Number.NEGATIVE_INFINITY;
  return [...rows].sort(
    (a, b) =>
      Number(a.locked) - Number(b.locked) ||
      (figure(a) === figure(b) ? 0 : figure(b) - figure(a)),
  );
}

function Heading({
  id,
  title,
  summary,
  className,
}: {
  id: string;
  title: string;
  summary: string | null;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-baseline gap-x-2 px-4 pt-3.5 pb-2",
        className,
      )}
    >
      <h3
        id={id}
        className="text-base leading-5 font-[650] tracking-[-0.015em]"
      >
        {title}
      </h3>
      {/* Never cut off: a line that does not fit beside the heading wraps below it. */}
      <p className="text-[13px] text-muted-foreground">{summary}</p>
    </div>
  );
}

function Columns({
  byScore,
  onSort,
  className,
}: {
  byScore: boolean;
  onSort: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-9 items-center border-b px-4 text-xs text-muted-foreground",
        className,
      )}
    >
      <button
        type="button"
        onClick={onSort}
        className="flex h-9 flex-1 items-center gap-1"
      >
        {byScore ? "Most points first" : "Lineup order"}
        <SortChevrons />
      </button>
      <span className={cn(OWN_WIDTH, "text-right")}>own %</span>
      <span className={cn(VALUE_WIDTH, "text-right")}>val</span>
    </div>
  );
}

const swatch = "mr-1.5 inline-block h-[3px] w-3.5 rounded-[2px] align-middle";

function Legend({
  kind,
  className,
}: {
  kind: "points" | "projection" | "holes";
  className?: string;
}) {
  return (
    <p
      className={cn(
        "flex gap-4 pt-3.5 pr-4 pb-5 pl-16 text-xs text-muted-foreground",
        className,
      )}
    >
      <span>
        <i className={cn(swatch, "bg-foreground")} />
        {kind === "holes" ? "holes played today" : "points"}
      </span>
      {kind === "projection" ? (
        <span>
          <i className={cn(swatch, "bg-foreground/[0.26]")} />
          projection
        </span>
      ) : null}
    </p>
  );
}

/** Before the contest starts a lineup is only its slots. */
function Waiting({
  slots,
}: {
  slots: Extract<LineupView, { kind: "waiting" }>["slots"];
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className={cn(LINEUP_COLUMN, "md:px-3")}
    >
      <Heading
        id={headingId}
        title="Lineup"
        summary="revealed as each game starts"
      />
      <div className="border-t px-4 pt-4 pb-6">
        <ul className="grid grid-cols-9 gap-1 md:max-w-[608px]">
          {slots.map((slot) => (
            <li key={slot.key}>
              <PositionChip
                chip={slot.chip}
                className="h-6 w-full border-dashed"
              />
              <span className="sr-only">, locked</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * Where a group carries the column header: always, or only while the lineup is stacked or split. With
 * nothing playing, the header leads the stacked groups but sits on the wide column once they split.
 */
type Header = "always" | "stacked" | "split" | null;

const HEADER_CLASS = {
  always: undefined,
  stacked: "md:@min-[680px]:hidden",
  split: "hidden md:@min-[680px]:flex",
};

function Group({
  group,
  byScore,
  header,
  onSort,
  narrow,
}: {
  group: LineupRowGroup;
  byScore: boolean;
  header: Header;
  onSort: () => void;
  /** Set on the group that takes the narrow column when the lineup splits. */
  narrow: boolean;
}) {
  const headingId = useId();
  const rows = byScore ? byPoints(group.rows) : group.rows;
  // Whether no column header of its own sits over the rows, stacked and split.
  const bareStacked = header === null || header === "split";
  const bareSplit = header === null || header === "stacked";
  return (
    <section aria-labelledby={headingId}>
      <Heading
        id={headingId}
        title={group.title}
        summary={group.summary}
        className={
          narrow && bareSplit
            ? "md:@min-[680px]:border-b md:@min-[680px]:pb-[43px]"
            : undefined
        }
      />
      {header ? (
        <Columns
          byScore={byScore}
          onSort={onSort}
          className={HEADER_CLASS[header]}
        />
      ) : null}
      {/* A group under the column header's rule needs its own only when it has players to rule off. */}
      <ul
        className={cn(
          bareStacked && group.rows.some((row) => !row.locked) && "border-t",
          (narrow || header === "split") && "md:@min-[680px]:border-t-0",
        )}
      >
        {rows.map((row) => (
          <LineupRow key={row.id} row={row} />
        ))}
      </ul>
    </section>
  );
}

/** A lineup as unboxed player rows: Playing now, Yet to play and Final. */
function LineupGroups({
  players,
  sport,
  golf,
  contestState,
}: {
  players: LiveLineupPlayer[];
  sport: string;
  golf: boolean;
  contestState: ContestState;
}) {
  const [byScore, setByScore] = useState(true);
  const { ref, remember } = useGlide(byScore);
  const view = lineupView(players, { sport, golf, contestState });
  if (view.kind === "waiting") return <Waiting slots={view.slots} />;
  const revealed = (group: LineupRowGroup) =>
    group.rows.some((row) => !row.locked);
  const first = view.groups.find(revealed);
  const last = view.groups.filter(revealed).at(-1);
  const sort = () => {
    remember();
    setByScore(!byScore);
  };
  const narrow = (group: LineupRowGroup) => group.id === "pre-game";
  const split =
    view.groups.some(narrow) && view.groups.some((group) => !narrow(group));
  // Nothing is playing: the group that leads the stack takes the narrow column once split.
  const wide =
    split && first && narrow(first)
      ? view.groups.find((group) => revealed(group) && !narrow(group))
      : undefined;
  // Whichever group tops the wide column lines up with the narrow one.
  const topWide = split
    ? view.groups.find((group) => !narrow(group))
    : undefined;
  const headerOf = (group: LineupRowGroup): Header => {
    if (group === first) return wide ? "stacked" : "always";
    return group === wide ? "split" : null;
  };
  return (
    <div ref={ref} className={cn(LINEUP_COLUMN, "@container md:px-3")}>
      <div className={cn(split && SPLIT)}>
        {view.groups.map((group, index) => (
          <Fragment key={group.id}>
            {/* The legend already parts the group after it from the rows above. */}
            <div
              className={cn(
                index > 0 && view.groups[index - 1] !== last && "mt-5",
                group === topWide && "md:@min-[680px]:mt-0",
                split && (narrow(group) ? NARROW_COLUMN : WIDE_COLUMN),
              )}
            >
              <Group
                group={group}
                byScore={byScore}
                header={headerOf(group)}
                onSort={sort}
                narrow={split && narrow(group)}
              />
            </div>
            {group === last ? (
              <Legend
                kind={view.legend}
                className={
                  split
                    ? cn(WIDE_COLUMN, "md:@min-[680px]:row-start-3")
                    : undefined
                }
              />
            ) : null}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

export default LineupGroups;
