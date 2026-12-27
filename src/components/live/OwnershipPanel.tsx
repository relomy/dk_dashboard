import { useMemo } from "react";
import { cn } from "@/lib/utils";
import type { LiveModel } from "../../lib/liveModel";
import {
  barAt,
  barReading,
  ownershipPanel,
  type BarTone,
  type OwnershipBar,
  type OwnershipChart,
} from "../../lib/ownershipPanel";
import { Missing } from "./cardAtoms";
import { LINEUP_COLUMN, PANEL_MOOD } from "./presentation";
import { useWidth } from "./useCrowdCanvas";
import { useCrowdPointer } from "./useCrowdPointer";

/** A bar this wide carries its whole-number ownership above it. */
const LABEL_PX = 21;
/** A wider bar leaves a gap before the next one. */
const GAP_FROM_PX = 4;

/** Amber is ownership; a final game is grey, and so is one whose state the feed does not give. */
const TONE_CLASS: Record<BarTone, string> = {
  final:
    "bg-[linear-gradient(color-mix(in_oklab,var(--foreground)_55%,var(--panel-bg))_0_3px,color-mix(in_oklab,var(--foreground)_20%,var(--panel-bg))_3px)]",
  "in-play": "bg-[linear-gradient(var(--cash-line)_0_3px,var(--own-bar)_3px)]",
  "not-started":
    "bg-[color-mix(in_oklab,var(--cash-line)_22%,var(--panel-bg))] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--cash-line)_60%,var(--panel-bg))]",
  unknown:
    "bg-[color-mix(in_oklab,var(--foreground)_10%,var(--panel-bg))] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_45%,var(--panel-bg))]",
};

/** The room above the tallest bar for its number. */
const barHeight = (pct: number, most: number) =>
  `calc((100% - 20px) * ${pct / most})`;

function Bars({
  chart,
  width,
  lit,
  read,
}: {
  chart: OwnershipChart;
  width: number;
  lit: ReadonlySet<string> | null;
  read: OwnershipBar | "hidden" | null;
}) {
  const share = (part: number) => `${(part / chart.total) * 100}%`;
  // Where each bar starts, in ownership; the last entry is where the hidden block does.
  const starts = [0];
  for (const bar of chart.bars) starts.push((starts.at(-1) ?? 0) + bar.pct);
  return (
    <>
      {chart.bars.map((bar, index) => {
        const left = starts[index] ?? 0;
        const wide = (bar.pct / chart.total) * width;
        const off = lit !== null && !lit.has(bar.key);
        const at = read !== "hidden" && read?.key === bar.key;
        return (
          <span key={bar.key}>
            <i
              data-testid="ownership-bar"
              data-player={bar.name}
              data-tone={bar.tone}
              data-dimmed={off || undefined}
              className={cn(
                "absolute bottom-0 rounded-t-[2px] motion-safe:transition-[opacity,height] motion-safe:duration-500",
                at ? "bg-foreground" : TONE_CLASS[bar.tone],
                off && "opacity-[.22]",
              )}
              style={{
                left: share(left),
                width:
                  wide > GAP_FROM_PX
                    ? `calc(${share(bar.pct)} - 1.5px)`
                    : `max(0.6px, ${share(bar.pct)})`,
                height: barHeight(bar.pct, chart.most),
              }}
            />
            {wide >= LABEL_PX && !off ? (
              <b
                data-testid="ownership-label"
                className="absolute -translate-x-1/2 text-xs leading-[14px] font-semibold"
                style={{
                  left: share(left + bar.pct / 2),
                  bottom: `calc(${barHeight(bar.pct, chart.most)} + 3px)`,
                }}
              >
                {Math.round(bar.pct)}
              </b>
            ) : null}
          </span>
        );
      })}
      {chart.hidden > 0 ? (
        <i
          data-testid="ownership-hidden"
          className="absolute right-0 bottom-0 h-[46px] bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--foreground)_20%,transparent)_0_1px,transparent_1px_6px)]"
          style={{ left: `calc(${share(starts.at(-1) ?? 0)} + 2px)` }}
        />
      ) : null}
    </>
  );
}

/** The groups' shares under the bars, or the player being read. */
function Axis({
  chart,
  read,
  reveal,
}: {
  chart: OwnershipChart;
  read: OwnershipBar | "hidden" | null;
  reveal: string;
}) {
  return (
    // Both take one cell, so reading a bar never moves what is below.
    <div className="mt-1.5 grid text-[13px] leading-5 text-(--panel-dim) md:text-sm [&_b]:font-semibold [&_b]:text-foreground">
      <p
        data-testid="ownership-axis"
        className={cn(
          "flex flex-wrap justify-between gap-x-3 [grid-area:1/1]",
          read !== null && "invisible",
        )}
      >
        {typeof chart.axis === "string" ? (
          <span>{chart.axis}</span>
        ) : (
          chart.axis.map(({ figure, label }) => (
            <span key={label} className="whitespace-nowrap">
              <b>{figure}%</b> {label}
            </span>
          ))
        )}
      </p>
      {read === null ? null : (
        <p
          data-testid="ownership-reading"
          className="flex justify-between gap-3 [grid-area:1/1]"
        >
          {read === "hidden" ? (
            <span>{reveal}</span>
          ) : (
            <>
              <b className="min-w-0 truncate">{read.name}</b>
              <span className="shrink-0">{barReading(read)}</span>
            </>
          )}
        </p>
      )}
    </div>
  );
}

/** One bar per player. A drag or a hover reads one; the list below is the keyboard's way to a player. */
function Chart({
  chart,
  lit,
  reveal,
}: {
  chart: OwnershipChart;
  lit: ReadonlySet<string> | null;
  reveal: string;
}) {
  const [field, width] = useWidth();
  const { scrub, handlers } = useCrowdPointer({
    pins: [],
    width,
    scrubbable: true,
    onPick: () => {},
  });
  const read = scrub === null ? null : barAt(chart, scrub / width);
  return (
    <>
      <div
        ref={field}
        role="img"
        aria-label={chart.description}
        data-testid="ownership-chart"
        className="relative mt-4 h-[132px] cursor-crosshair touch-pan-y border-b select-none md:h-[170px]"
        {...handlers}
      >
        <Bars chart={chart} width={width} lit={lit} read={read} />
      </div>
      <Axis chart={chart} read={read} reveal={reveal} />
    </>
  );
}

/**
 * The neutral panel leading Players: how much ownership is still to come, over one bar per player.
 * `lit` holds the players a filter or a search matches, and is null when neither is on.
 */
function OwnershipPanel({
  model,
  lit,
  className,
}: {
  model: LiveModel;
  lit: ReadonlySet<string> | null;
  className?: string;
}) {
  const view = useMemo(() => ownershipPanel(model), [model]);
  return (
    <section
      aria-label="Ownership"
      className={cn(
        LINEUP_COLUMN,
        PANEL_MOOD.neutral,
        // On phones it hangs from the top bar, edge to edge.
        "-mt-3 px-4 pt-4.5 pb-3.5 tabular-nums md:mt-0 md:rounded-xl md:px-7 md:pt-[22px] md:pb-[18px]",
        className,
      )}
    >
      {view.status === null ? null : (
        <p className="text-sm leading-[18px] font-semibold md:text-[15px]">
          {view.status}
        </p>
      )}
      <p className="mt-1 flex items-baseline justify-between gap-3">
        <span className="text-[46px] leading-[50px] font-[650] tracking-[-0.045em] whitespace-nowrap max-[379px]:text-[42px] md:text-[64px] md:leading-[70px]">
          {view.headline ?? <Missing />}
          {view.suffix === null ? null : (
            <small className="ml-0.5 text-[22px] font-semibold tracking-[-0.02em]">
              {" "}
              {view.suffix}
            </small>
          )}
        </span>
        {view.name === null ? null : (
          <span className="min-w-0 truncate text-xl font-[550] tracking-[-0.02em] md:text-2xl">
            {view.name}
          </span>
        )}
      </p>
      {view.sub === null && view.aside === null ? null : (
        <p className="flex justify-between gap-3 text-[13px] leading-[18px] text-(--panel-dim) md:text-sm">
          <span>{view.sub}</span>
          {view.aside === null ? null : (
            <span className="shrink-0">
              {view.aside.before}
              <b className="font-semibold text-foreground">
                {view.aside.strong}
              </b>
              {view.aside.after}
            </span>
          )}
        </p>
      )}
      {view.chart === null ? null : (
        <Chart chart={view.chart} lit={lit} reveal={view.reveal} />
      )}
    </section>
  );
}

export default OwnershipPanel;
