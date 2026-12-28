import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import type { ReplayTime } from "../../hooks/useReplayTime";
import type { Replay, ReplayVip } from "../../lib/replay";
import {
  cashLineMoves,
  replayChart,
  seenLabelPreference,
  seenLabelSide,
  type Chart,
  type SeenSide,
} from "../../lib/replayChart";
import { marginAt, stepTime } from "../../lib/replayView";
import { marginWord } from "../../lib/panel";
import { vipColorToken } from "../live/presentation";

const KEY_STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowDown: -1,
  ArrowRight: 1,
  ArrowUp: 1,
  PageDown: -6,
  PageUp: 6,
  Home: -Infinity,
  End: Infinity,
};

const vipColor = (index: number) => `var(${vipColorToken(index)})`;

/** The element's width, so circles and text keep their shape; 320 where nothing is laid out. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth || 320);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** The VIPs' lines: the others thin in their own colours, the chosen one bold, green over rose. */
function Lines({
  chart,
  chosen,
  id,
}: {
  chart: Chart;
  chosen: number;
  id: string;
}) {
  const mine = chart.lines[chosen];
  return (
    <>
      {chart.lines.map((line, index) =>
        index === chosen ? null : (
          <path
            key={index}
            d={line.line}
            fill="none"
            stroke={vipColor(index)}
            strokeWidth={1.5}
            opacity={0.6}
          />
        ),
      )}
      {mine
        ? (
            [
              ["up", "var(--cashing)"],
              ["down", "var(--non-cashing)"],
            ] as const
          ).map(([side, color]) => (
            <g key={side} clipPath={`url(#${id}-${side})`}>
              <path d={mine.area} fill={color} opacity={0.2} />
              <path
                d={mine.line}
                fill="none"
                stroke={color}
                strokeWidth={2.5}
                strokeLinejoin="round"
              />
            </g>
          ))
        : null}
    </>
  );
}

/** The time cursor: a rule, a dot on each line and the handle at its foot. */
function Cursor({
  chart,
  chosen,
  step,
  width,
  height,
}: {
  chart: Chart;
  chosen: number;
  step: number;
  width: number;
  height: number;
}) {
  const x = chart.xs[step] ?? 0;
  return (
    <>
      <line
        data-testid="cursor-line"
        x1={x}
        x2={x}
        y1={0}
        y2={height}
        stroke="var(--foreground)"
        opacity={0.8}
      />
      {/* The chosen VIP's dot is drawn last, on top. */}
      {[
        ...chart.lines
          .map((_, index) => index)
          .filter((index) => index !== chosen),
        chosen,
      ].map((index) => {
        const margin = chart.lines[index]?.margins[step] ?? null;
        return margin === null ? null : (
          <circle
            key={index}
            cx={x}
            cy={chart.y(margin)}
            r={index === chosen ? 6 : 4}
            fill={vipColor(index)}
            stroke="var(--panel-bg)"
            strokeWidth={2}
          />
        );
      })}
      <g
        transform={`translate(${Math.max(13, Math.min(width - 13, x))} ${height})`}
      >
        <rect
          x={-13}
          y={-8}
          width={26}
          height={16}
          rx={8}
          fill="var(--foreground)"
        />
        <path
          d="M-4-3l-3 3 3 3M4-3l3 3-3 3"
          fill="none"
          stroke="var(--background)"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </>
  );
}

/** The grid behind the lines: game starts and the stretches with no snapshots. */
function Ground({
  chart,
  id,
  height,
}: {
  chart: Chart;
  id: string;
  height: number;
}) {
  return (
    <>
      <defs>
        <pattern
          id={`${id}-hatch`}
          width={6}
          height={6}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width={1} height={6} fill="var(--foreground)" opacity={0.25} />
        </pattern>
      </defs>
      {chart.starts.map(({ x, label }) => (
        <g key={x}>
          <line x1={x} x2={x} y1={0} y2={height} stroke="var(--border)" />
          <text x={x === 0 ? 0 : x + 5} y={height + 18}>
            {label}
          </text>
        </g>
      ))}
      {chart.gaps.map((gap) => (
        <rect
          key={gap.x}
          data-testid="gap"
          x={gap.x}
          y={0}
          width={gap.width}
          height={height}
          fill={`url(#${id}-hatch)`}
        />
      ))}
    </>
  );
}

/** A dashed rule at the moment the user last looked, drawn behind the margins. */
function SeenLine({ x, height }: { x: number; height: number }) {
  return (
    <line
      data-testid="seen-line"
      x1={x}
      x2={x}
      y1={0}
      y2={height}
      stroke="var(--foreground)"
      strokeDasharray="3 4"
      opacity={0.55}
    />
  );
}

/** The rule's label, drawn over the margins so they don't strike it through. */
function SeenLabel({
  x,
  cursor,
  width,
  height,
}: {
  x: number;
  cursor: number;
  width: number;
  height: number;
}) {
  const [side, setSide] = useState<SeenSide | null>(null);
  const next = seenLabelSide(x, cursor, width, side);
  // Kept from render to render, so the label only moves when the cursor reaches it.
  if (next !== side) setSide(next);
  const after = (next ?? seenLabelPreference(x, width)) === "after";
  return (
    <text
      data-testid="seen-label"
      x={after ? x + 6 : x - 6}
      // Clear of the time handle, which rides along the foot.
      y={height - 14}
      textAnchor={after ? "start" : "end"}
      // Out of sight while the cursor leaves it no room; the rule stays.
      opacity={next === null ? 0 : 1}
      className="stroke-(--panel-bg) stroke-4 [paint-order:stroke]"
    >
      you last looked
    </text>
  );
}

/** "cash line", which leaves its home while the cursor is in the way. */
function CashLabel({
  home,
  away,
  cursor,
  y,
}: {
  home: number;
  away: number | undefined;
  /** Null at rest, where the label stays home. */
  cursor: number | null;
  y: number;
}) {
  const [moved, setMoved] = useState(false);
  const next =
    away !== undefined && cursor !== null && cashLineMoves(home, cursor, moved);
  // Kept from render to render, like the side of "you last looked".
  if (next !== moved) setMoved(next);
  return (
    <text
      data-testid="cash-label"
      x={next ? away : home}
      y={y}
      textAnchor="end"
      className="fill-cash-line stroke-(--panel-bg) stroke-4 font-semibold [paint-order:stroke]"
    >
      cash line
    </text>
  );
}

/** The margin chart, which is also the time slider: drag it, or use the arrow keys. */
export function ReplayChart({
  replay,
  vip,
  time,
  running,
  seenAt,
}: {
  replay: Replay;
  vip: ReplayVip;
  time: ReplayTime;
  /** The contest is running, so the chart ends at now. */
  running: boolean;
  /** When the user last looked, for the dashed line. */
  seenAt: number | null;
}) {
  const id = useId();
  const [ref, width] = useWidth();
  const height = width >= 560 ? 280 : 196;
  // Playback and dragging render on every step; the geometry only changes with these.
  const chart = useMemo(
    () => replayChart(replay, width, height, { running, seenAt }),
    [replay, width, height, running, seenAt],
  );
  const chosen = replay.vips.indexOf(vip);
  const last = replay.steps.length - 1;
  const step = time.step ?? last;
  const margin = marginAt(replay, vip, step);
  const cursor = chart.xs[step] ?? width;
  const atNow = running && time.step === null;

  const seekTo = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    time.seek(chart.stepAt(event.clientX - box.left));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const by = KEY_STEPS[event.key];
    if (by === undefined) return;
    event.preventDefault();
    time.seek(Math.max(0, Math.min(last, step + by)));
  };

  // What has happened is drawn in full, what comes later faint.
  const parts =
    time.step === null
      ? [{ clip: undefined, opacity: 1 }]
      : [
          { clip: `url(#${id}-was)`, opacity: 1 },
          { clip: `url(#${id}-yet)`, opacity: 0.28 },
        ];
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={`Time, ${vip.name}'s margin over the cash line`}
      aria-valuemin={0}
      // Resting on a running contest, updates must not be read out, so nothing here changes with them.
      aria-valuemax={atNow ? 1 : last}
      aria-valuenow={atNow ? 1 : step}
      aria-valuetext={
        atNow
          ? "Now"
          : `${stepTime(replay, step)}, ${margin === null ? "no margin" : marginWord(margin)}`
      }
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        time.setDragging(true);
        seekTo(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          seekTo(event);
      }}
      onLostPointerCapture={() => time.setDragging(false)}
      className="relative mt-3 cursor-crosshair touch-pan-y rounded-md select-none"
    >
      <svg
        aria-hidden="true"
        width="100%"
        height={height + 24}
        viewBox={`0 0 ${width} ${height + 24}`}
        className="block overflow-visible fill-(--panel-dim) text-xs"
      >
        <Ground chart={chart} id={id} height={height} />
        {chart.seenX === null ? null : (
          <SeenLine x={chart.seenX} height={height} />
        )}
        {running ? (
          <text x={width} y={height + 18} textAnchor="end">
            now
          </text>
        ) : null}
        <clipPath id={`${id}-up`}>
          <rect width={width} height={chart.zero} />
        </clipPath>
        <clipPath id={`${id}-down`}>
          <rect y={chart.zero} width={width} height={height - chart.zero + 4} />
        </clipPath>
        <clipPath id={`${id}-was`}>
          <rect x={-8} y={-8} width={cursor + 8} height={height + 16} />
        </clipPath>
        <clipPath id={`${id}-yet`}>
          <rect
            x={cursor}
            y={-8}
            width={width - cursor + 8}
            height={height + 16}
          />
        </clipPath>
        {parts.map(({ clip, opacity }) => (
          <g key={opacity} clipPath={clip} opacity={opacity}>
            <Lines chart={chart} chosen={chosen} id={id} />
          </g>
        ))}
        <line
          x1={0}
          x2={width}
          y1={chart.zero}
          y2={chart.zero}
          stroke="var(--cash-line)"
          strokeWidth={1.5}
        />
        <CashLabel
          home={chart.cashLineX}
          away={chart.cashLineAwayX}
          cursor={time.step === null ? null : cursor}
          y={chart.zero - 6}
        />
        {chart.seenX === null ? null : (
          <SeenLabel
            x={chart.seenX}
            cursor={cursor}
            width={width}
            height={height}
          />
        )}
        {vip.turningPoints.map((point) => (
          <circle
            key={point.step}
            data-testid="turning-mark"
            cx={chart.xs[point.step]}
            cy={chart.y(point.margin)}
            r={4.5}
            fill="var(--panel-bg)"
            stroke="var(--foreground)"
            strokeWidth={2}
            opacity={point.step > step ? 0.35 : 1}
          />
        ))}
        <Cursor
          chart={chart}
          chosen={chosen}
          step={step}
          width={width}
          height={height}
        />
      </svg>
    </div>
  );
}
