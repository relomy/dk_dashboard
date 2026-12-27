import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { cutLayout, type CutLayout } from "../../lib/cutLayout";
import {
  cutPanel,
  wholeChance,
  type CutColumn,
  type CutView,
} from "../../lib/cutPanel";
import { formatToPar } from "../../lib/format";
import type { LivePoolPlayer, LiveProjectedCut } from "../../lib/liveModel";
import BehindBadge from "./BehindBadge";
import { OWNERSHIP_PANEL } from "./presentation";
import { useWidth } from "./useCrowdCanvas";

/** A row of chances, and the room under the columns for the score axis. */
const CHANCE_ROW = 16;
const AXIS = 20;

/** One score: its shading and chance, the golfers on it and its place on the axis. */
function Column({
  column,
  index,
  offset,
  chanceRow,
  layout,
  lit,
}: {
  column: CutColumn;
  index: number;
  /** Columns from the likeliest, for thinning the axis. */
  offset: number;
  /** Which row of chances this one's takes. */
  chanceRow: number;
  layout: CutLayout;
  lit: ReadonlySet<string> | null;
}) {
  const { pct, likeliest } = column;
  const percent =
    layout.percentOn === "all" ||
    (likeliest && layout.percentOn === "likeliest");
  const ink = likeliest ? "text-foreground" : "text-(--panel-dim)";
  return (
    <div
      data-testid="cut-column"
      data-score={column.scoreToPar}
      className="absolute inset-y-0"
      style={{ left: index * layout.column, width: layout.column }}
    >
      {pct === null ? null : (
        <>
          <i
            data-testid="cut-shade"
            className="absolute inset-x-px rounded-t-[4px]"
            style={{
              top: layout.chanceRows * CHANCE_ROW + 4,
              bottom: AXIS,
              background: `color-mix(in oklab, var(--foreground) ${Math.round(pct * 0.42)}%, transparent)`,
            }}
          />
          <span
            data-testid="cut-chance"
            className={cn(
              "absolute left-1/2 -translate-x-1/2 text-xs leading-4 font-semibold",
              ink,
            )}
            style={{ top: chanceRow * CHANCE_ROW }}
          >
            {wholeChance(pct)}
            {percent ? "%" : ""}
          </span>
        </>
      )}
      {column.dots.map((dot, place) => (
        <i
          key={dot.key}
          data-testid="cut-dot"
          data-player={dot.name}
          data-dimmed={(lit !== null && !lit.has(dot.key)) || undefined}
          title={`${dot.name} ${dot.ownershipPct.toFixed(1)}%`}
          className="absolute left-1/2 -translate-x-1/2 rounded-full data-dimmed:opacity-[.22] motion-safe:transition-opacity motion-safe:duration-500"
          style={{
            width: layout.dot,
            height: layout.dot,
            bottom: AXIS + 2 + place * (layout.dot + layout.gap),
            background: `color-mix(in oklab, var(--cash-line) ${dot.strength}%, var(--panel-bg))`,
          }}
        />
      ))}
      {offset % layout.labelEvery === 0 ? (
        <span
          data-testid="cut-score"
          className={cn(
            "absolute bottom-0 left-1/2 -translate-x-1/2 text-xs leading-4 whitespace-nowrap",
            ink,
            likeliest && "font-[650]",
          )}
        >
          {formatToPar(column.scoreToPar)}
        </span>
      ) : null}
    </div>
  );
}

/** The columns, as one image with a text description; the list below is the keyboard's way to a golfer. */
function Chart({
  view,
  isPhone,
  lit,
}: {
  view: CutView;
  isPhone: boolean;
  lit: ReadonlySet<string> | null;
}) {
  const [field, width] = useWidth();
  const layout = cutLayout(
    { columns: view.columns.length, most: view.most },
    width,
    isPhone,
  );
  const likeliest = view.columns.findIndex((column) => column.likeliest);
  // Chances are staggered in the order they stand, skipping the scores that have none.
  const chances = view.columns.filter((column) => column.pct !== null);
  return (
    <div
      ref={field}
      role="img"
      aria-label={view.description}
      data-testid="cut-chart"
      className="relative mt-3.5"
      style={{
        height: layout.chanceRows * CHANCE_ROW + 4 + layout.pile + AXIS,
      }}
    >
      <i className="absolute inset-x-0 border-b" style={{ bottom: AXIS - 1 }} />
      {view.columns.map((column, index) => (
        <Column
          key={column.scoreToPar}
          column={column}
          index={index}
          offset={Math.abs(index - likeliest)}
          chanceRow={Math.max(0, chances.indexOf(column)) % layout.chanceRows}
          layout={layout}
          lit={lit}
        />
      ))}
    </div>
  );
}

/**
 * The neutral panel leading golf Players while a cut is projected: the likeliest cut score, over the
 * owned golfers on their scores. `lit` holds the golfers a filter or a search matches, and is null when
 * neither is on.
 */
function CutPanel({
  cut,
  pool,
  isPhone,
  lit,
  className,
}: {
  cut: LiveProjectedCut;
  pool: LivePoolPlayer[];
  isPhone: boolean;
  lit: ReadonlySet<string> | null;
  className?: string;
}) {
  const view = useMemo(() => cutPanel(cut, pool), [cut, pool]);
  return (
    <section
      aria-labelledby="projected-cut"
      className={cn(OWNERSHIP_PANEL, className)}
    >
      <div className="flex min-h-[18px] items-center justify-between gap-2">
        <h2
          id="projected-cut"
          className="text-sm leading-[18px] font-semibold md:text-[15px]"
        >
          Projected cut
        </h2>
        <BehindBadge minutes={cut.behindMinutes} />
      </div>
      <p className="mt-1 flex items-baseline justify-between gap-3 leading-[50px] md:leading-[70px]">
        <span
          data-testid="cut-headline"
          className="text-[46px] font-[650] tracking-[-0.045em] whitespace-nowrap max-[379px]:text-[42px] md:text-[64px]"
        >
          {view.headline}
        </span>
        <span
          data-testid="cut-likelihood"
          className="text-[26px] font-[550] tracking-[-0.03em] md:text-4xl"
        >
          {view.chance}
        </span>
      </p>
      <p className="flex justify-between gap-3 text-[13px] leading-[18px] text-(--panel-dim) md:text-sm">
        <span data-testid="cut-count">
          {view.count === null ? null : (
            <>
              <b className="font-semibold text-foreground">
                {view.count.inside} of {view.count.owned}
              </b>{" "}
              owned {view.count.owned === 1 ? "golfer" : "golfers"} inside it
            </>
          )}
        </span>
        <span className="text-right">chance it falls here</span>
      </p>
      <Chart view={view} isPhone={isPhone} lit={lit} />
      <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-xs leading-5 text-(--panel-dim) md:text-[13px]">
        <span>Shading is the chance of the cut</span>
        <span>Brighter dot, more owned</span>
      </p>
    </section>
  );
}

export default CutPanel;
