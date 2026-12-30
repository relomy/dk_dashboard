import type { Replay } from "./replay";
import { marginAt, replayGaps, timeLabel } from "./replayView";

// The margin chart's geometry: time across, each VIP's margin up, the cash line at zero.

const PAD = 8;
/** The smallest margin the chart makes room for either side of the line. */
const MIN_SPAN = 8;
/** Start times closer than this would print over each other, so only one of them is marked. */
const LABEL_GAP = 64;

export interface ChartLine {
  /** An SVG path, broken at gaps and unknown margins. */
  line: string;
  /** The same stretches closed to the cash line, for the fill. */
  area: string;
  margins: (number | null)[];
}

/** Game start times within the replay; its first step when the file names none. */
function starts(replay: Replay): number[] {
  const first = Date.parse(replay.steps[0]?.at ?? "");
  const last = Date.parse(replay.steps.at(-1)?.at ?? "");
  const known = Object.values(replay.players).flatMap(({ gameStart }) => {
    const at = gameStart === null ? Number.NaN : Date.parse(gameStart);
    // A start just before the first snapshot still labels the left edge.
    return at >= first - 15 * 60_000 && at <= last ? [Math.max(first, at)] : [];
  });
  return [...new Set(known.length > 0 ? known : [first])].sort((a, b) => a - b);
}

/** A rule and its time for each start whose time fits; golf has a tee time every few minutes. */
function startMarks(
  replay: Replay,
  xAt: (time: number) => number,
  width: number,
  /** Room kept clear at the right end, where a running contest says "now". */
  clear: number,
  timeZone: string | undefined,
) {
  let marked = -LABEL_GAP;
  return starts(replay).flatMap((time) => {
    const x = xAt(time);
    if (x - marked < LABEL_GAP || x > width - clear) return [];
    marked = x;
    return [
      { x, label: timeLabel(replay, new Date(time).toISOString(), timeZone) },
    ];
  });
}

/** About how wide "cash line" draws. */
const CASH_LABEL_WIDTH = 64;
/** About how wide "you last looked" draws. */
const SEEN_LABEL_WIDTH = 92;
/** Room the cursor must leave a spot that is not showing its label, so it doesn't flicker. */
const TAKE = 5;
/** How close the cursor may come to the showing label before it moves or hides. */
const KEEP = 1;

/** Whether the cursor leaves this much room either side of a label. */
const cursorClear = (
  left: number,
  labelWidth: number,
  cursor: number,
  room: number,
) => cursor < left - room || cursor > left + labelWidth + room;

/**
 * Where "cash line" fits, as right ends: the one whose stretch behind it has the lines furthest
 * above, and the best of those clear of it, for when the cursor is in the way. A narrow chart has
 * no second one.
 */
function cashLineSpots(lines: ChartLine[], xs: number[], width: number) {
  // Far enough apart that the cursor is never too close to both.
  const apart = CASH_LABEL_WIDTH + TAKE * 2;
  const room = (right: number) =>
    Math.min(
      ...lines.flatMap(({ margins }) =>
        margins.map((margin, step) => {
          const x = xs[step] ?? 0;
          return margin !== null &&
            margin >= 0 &&
            x > right - CASH_LABEL_WIDTH &&
            x <= right
            ? margin
            : Number.MAX_SAFE_INTEGER;
        }),
      ),
    );
  const spots = xs
    .filter((right) => right >= CASH_LABEL_WIDTH)
    .map((right) => ({ right, room: room(right) }));
  // The first of equals wins.
  const best = (from: typeof spots) =>
    from.reduce<(typeof spots)[number] | undefined>(
      (top, spot) => (!top || spot.room > top.room ? spot : top),
      undefined,
    )?.right;
  const home = best(spots) ?? width;
  return {
    home,
    away: best(spots.filter(({ right }) => Math.abs(right - home) >= apart)),
  };
}

/** Whether "cash line" leaves its home for the second spot, given where it is now. */
export function cashLineMoves(home: number, cursor: number, moved: boolean) {
  return !cursorClear(
    home - CASH_LABEL_WIDTH,
    CASH_LABEL_WIDTH,
    cursor,
    moved ? TAKE : KEEP,
  );
}

export type SeenSide = "after" | "before";

/** Which side of its rule the label prefers: after it, unless that runs off the chart. */
export const seenLabelPreference = (x: number, width: number): SeenSide =>
  x + 6 + SEEN_LABEL_WIDTH > width ? "before" : "after";

/**
 * The side of the rule where the label stays inside the chart and the time cursor doesn't strike
 * through it, keeping the side it is on while it can; null hides it.
 */
export function seenLabelSide(
  x: number,
  cursor: number,
  width: number,
  current: SeenSide | null,
): SeenSide | null {
  const clear = (side: SeenSide, room: number) => {
    const left = side === "after" ? x + 6 : x - 6 - SEEN_LABEL_WIDTH;
    const right = left + SEEN_LABEL_WIDTH;
    return (
      left >= 0 &&
      right <= width &&
      cursorClear(left, SEEN_LABEL_WIDTH, cursor, room)
    );
  };
  if (current && clear(current, KEEP)) return current;
  const preferred = seenLabelPreference(x, width);
  const other: SeenSide = preferred === "after" ? "before" : "after";
  return [preferred, other].find((side) => clear(side, TAKE)) ?? null;
}

export function replayChart(
  replay: Replay,
  width: number,
  height: number,
  {
    running = false,
    seenAt = null,
    timeZone,
  }: {
    running?: boolean;
    seenAt?: number | null;
    /** For the start times; the viewer's own zone when left out. */
    timeZone?: string;
  } = {},
) {
  const times = replay.steps.map(({ at }) => Date.parse(at));
  const first = times[0] ?? 0;
  const span = (times.at(-1) ?? first) - first || 1;
  const xAt = (time: number) => ((time - first) / span) * width;
  const xs = times.map(xAt);
  const margins = replay.vips.map((vip) =>
    replay.steps.map((_, step) => marginAt(replay, vip, step)),
  );
  const known = margins.flat().filter((margin) => margin !== null);
  const high = Math.max(MIN_SPAN, ...known);
  const low = Math.min(-MIN_SPAN, ...known);
  const y = (margin: number) =>
    PAD + ((high - margin) / (high - low)) * (height - PAD * 2);
  const zero = y(0);
  const point = (step: number, margin: number) =>
    `${(xs[step] ?? 0).toFixed(1)} ${y(margin).toFixed(1)}`;

  const lines: ChartLine[] = margins.map((values) => {
    const runs: { step: number; margin: number }[][] = [[]];
    values.forEach((margin, step) => {
      if (margin === null || replay.steps[step]?.gapBefore) runs.push([]);
      if (margin !== null) runs.at(-1)?.push({ step, margin });
    });
    const drawn = runs.filter((run) => run.length > 0);
    const path = (run: (typeof runs)[number]) =>
      run.map(({ step, margin }) => `L${point(step, margin)}`).join("");
    return {
      margins: values,
      line: drawn.map((run) => `M${path(run).slice(1)}`).join(""),
      area: drawn
        .map((run) => {
          const from = (xs[run[0]?.step ?? 0] ?? 0).toFixed(1);
          const to = (xs[run.at(-1)?.step ?? 0] ?? 0).toFixed(1);
          return `M${from} ${zero}${path(run)}L${to} ${zero}Z`;
        })
        .join(""),
    };
  });

  const cashLine = cashLineSpots(lines, xs, width);

  return {
    xs,
    y,
    zero,
    lines,
    starts: startMarks(
      replay,
      xAt,
      width,
      running ? LABEL_GAP + PAD * 2 : LABEL_GAP / 2,
      timeZone,
    ),
    /** Where the user last looked; null when that is unknown or outside the chart. */
    seenX:
      seenAt === null || seenAt < first || seenAt > (times.at(-1) ?? first)
        ? null
        : xAt(seenAt),
    gaps: replayGaps(replay).map(({ before, after }) => ({
      x: xs[before] ?? 0,
      width: (xs[after] ?? 0) - (xs[before] ?? 0),
    })),
    cashLineX: cashLine.home,
    /** The label's second spot, clear of the first; undefined when the chart is too narrow. */
    cashLineAwayX: cashLine.away,
    /** The step whose time is nearest a point across the chart. */
    stepAt(x: number) {
      return xs.reduce(
        (best, at, step) =>
          Math.abs(at - x) < Math.abs((xs[best] ?? 0) - x) ? step : best,
        0,
      );
    },
  };
}

export type Chart = ReturnType<typeof replayChart>;
