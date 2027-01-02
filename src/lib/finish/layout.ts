/** Where the picture draws its cash line and each row, and when each line grows on page load. */
import type { PictureRow } from "./rows";
import { lineScale, type BrokenScale } from "./scale";
import { ROW_HEIGHT } from "./window";

/** The user's best entry's row. */
const BIG_ROW = { desktop: 48, stacked: 42 };
/** Where the first row starts, and the extra room a break's label needs above it. */
const TOP = { desktop: 36, stacked: 36 };
const BREAK_LABEL_ROOM = 20;

/** The cash line's share of the width, beside the result with rows above it. */
export const LINE_SHARE = 0.445;
/** The width assumed before the picture is measured. */
export const DEFAULT_WIDTH = 1200;
/** The user's own bar shows even when they finished on the line. */
const MIN_OWN_LENGTH = 4;

/** The load animation: lines grow outward from the cash line, then the user's own. */
const GROW = { from: 150, spread: 250, duration: 350 };
const OWN = { delay: 650, duration: 400 };

export interface LaneLayout {
  row: PictureRow;
  top: number;
  height: number;
  length: number;
  /** Where the line ends, from the left edge. */
  end: number;
  delay: number;
  duration: number;
}

export interface StageLayout {
  /** The cash line's distance from the left edge. */
  lineX: number;
  /** Whether rows are drawn above the line (right of it) and below it. */
  anyCashed: boolean;
  anyMissed: boolean;
  broken: BrokenScale | null;
  /** The first row's top, and the foot of the last. */
  top: number;
  bottom: number;
  lanes: LaneLayout[];
}

export interface StageSize {
  width: number;
  stacked: boolean;
  /** Payouts differ, so rows need room for them. */
  payouts: boolean;
  /** Empty rows above the first. */
  pad?: number;
}

/** The line's place and the room either side of it. */
function frameX(
  { width, stacked, payouts }: StageSize,
  anyCashed: boolean,
  anyMissed: boolean,
) {
  const both = anyCashed && anyMissed;
  if (stacked) {
    const share = both ? 0.545 : anyCashed ? 0.46 : 0.59;
    const lineX = Math.round(width * share);
    return {
      lineX,
      above: width - lineX - (payouts ? 94 : 58),
      below: lineX - 44 - (payouts ? 90 : 54),
    };
  }
  const lineX = Math.round(width * (anyCashed ? LINE_SHARE : 0.58));
  return {
    lineX,
    above: width - lineX - (payouts ? 380 : 330),
    below: lineX - (payouts ? 360 : 310),
  };
}

export function stageLayout(rows: PictureRow[], size: StageSize): StageLayout {
  const anyCashed = rows.some((row) => row.cashed);
  const anyMissed = rows.some((row) => !row.cashed);
  const { lineX, above, below } = frameX(size, anyCashed, anyMissed);
  const distances = (cashed: boolean) =>
    rows.flatMap((row) =>
      row.cashed === cashed && row.margin !== null
        ? [Math.abs(row.margin)]
        : [],
    );
  const scale = lineScale(
    { span: above, distances: distances(true) },
    { span: below, distances: distances(false) },
    size.stacked ? 9 : 12,
  );

  const split = rows.findIndex((row) => !row.cashed);
  const at = (split < 0 ? rows.length : split) - 0.5;
  const fromLine = rows.map((_, index) => Math.abs(index - at));
  const nearest = Math.min(...fromLine);
  const furthest = Math.max(...fromLine);

  const kind = size.stacked ? "stacked" : "desktop";
  const top =
    TOP[kind] +
    (scale.broken ? BREAK_LABEL_ROOM : 0) +
    (size.pad ?? 0) * ROW_HEIGHT;
  let bottom = top;
  const lanes = rows.map((row, index): LaneLayout => {
    const height = row.best ? BIG_ROW[kind] : ROW_HEIGHT;
    const share =
      furthest > nearest
        ? ((fromLine[index] ?? 0) - nearest) / (furthest - nearest)
        : 0;
    const scaled =
      row.margin === null
        ? 0
        : Math.round(scale.length(Math.abs(row.margin)) * 10) / 10;
    const length =
      row.mine && row.margin !== null
        ? Math.max(MIN_OWN_LENGTH, scaled)
        : scaled;
    const lane = {
      row,
      top: bottom,
      height,
      length,
      end: row.cashed ? lineX + length : lineX - length,
      delay: row.mine ? OWN.delay : Math.round(GROW.from + share * GROW.spread),
      duration: row.mine ? OWN.duration : GROW.duration,
    };
    bottom += height;
    return lane;
  });

  return {
    lineX,
    anyCashed,
    anyMissed,
    broken: scale.broken,
    top,
    bottom,
    lanes,
  };
}
