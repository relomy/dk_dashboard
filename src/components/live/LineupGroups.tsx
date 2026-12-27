import { useId, useState } from "react";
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

/** Edge to edge on a phone; one column, capped, in the desktop content column. */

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
}: {
  id: string;
  title: string;
  summary: string | null;
}) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 px-4 pt-3.5 pb-2">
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
}: {
  byScore: boolean;
  onSort: () => void;
}) {
  return (
    <div className="flex h-9 items-center border-b px-4 text-xs text-muted-foreground">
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

function Legend({ kind }: { kind: "points" | "projection" | "holes" }) {
  return (
    <p className="flex gap-4 pt-3.5 pr-4 pb-5 pl-16 text-xs text-muted-foreground">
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
    <section aria-labelledby={headingId} className={cn(LINEUP_COLUMN, "mt-4")}>
      <Heading
        id={headingId}
        title="Lineup"
        summary="revealed as each game starts"
      />
      <ul className="grid grid-cols-9 gap-1 border-t px-4 pt-4 pb-6">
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
    </section>
  );
}

function Group({
  group,
  byScore,
  onSort,
}: {
  group: LineupRowGroup;
  byScore: boolean;
  /** Set on the one group that carries the column header. */
  onSort: (() => void) | null;
}) {
  const headingId = useId();
  const rows = byScore ? byPoints(group.rows) : group.rows;
  return (
    <section aria-labelledby={headingId}>
      <Heading id={headingId} title={group.title} summary={group.summary} />
      {onSort ? <Columns byScore={byScore} onSort={onSort} /> : null}
      {/* A group under the column header's rule needs its own only when it has players to rule off. */}
      <ul
        className={cn(
          !onSort && group.rows.some((row) => !row.locked) && "border-t",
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
  contestState,
}: {
  players: LiveLineupPlayer[];
  sport: string;
  contestState: ContestState;
}) {
  const [byScore, setByScore] = useState(true);
  const { ref, remember } = useGlide(byScore);
  const view = lineupView(players, { sport, contestState });
  if (view.kind === "waiting") return <Waiting slots={view.slots} />;
  const revealed = (group: LineupRowGroup) =>
    group.rows.some((row) => !row.locked);
  const first = view.groups.find(revealed);
  const last = view.groups.filter(revealed).at(-1);
  const sort = () => {
    remember();
    setByScore(!byScore);
  };
  return (
    <div ref={ref} className={cn(LINEUP_COLUMN, "mt-4")}>
      {view.groups.map((group, index) => (
        // The legend already parts the group after it from the rows above.
        <div
          key={group.id}
          className={cn(index > 0 && view.groups[index - 1] !== last && "mt-5")}
        >
          <Group
            group={group}
            byScore={byScore}
            onSort={group === first ? sort : null}
          />
          {group === last ? <Legend kind={view.legend} /> : null}
        </div>
      ))}
    </div>
  );
}

export default LineupGroups;
