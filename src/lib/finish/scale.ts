/**
 * How long each line is. The scale is linear unless every row shown is far from the cash line, on
 * one side of it: then a first part of fixed width stands for the points all rows share, and the
 * rest of the width covers only what differs.
 */

/** The broken scale's first part, as a share of the span. */
const FIRST_PART_SHARE = 0.25;
/**
 * The break only spreads the rows when its first part stands for a bigger share of the largest
 * distance than the share of the width it takes. Move this with `FIRST_PART_SHARE`: the extra
 * 0.05 covers the gap drawn at the break.
 */
const MIN_BREAK_SHARE = FIRST_PART_SHARE + 0.05;
/** Nearer than this, rows keep their true lengths. */
const MIN_BREAK_POINTS = 10;
/** How much of the shown spread is left between the break and the nearest row. */
const LEAD_IN = 0.15;

/**
 * The points the first part stands for, or null for a linear scale. `distances` are those of the
 * rows shown, from the cash line.
 */
export function breakPoints(
  distances: number[],
  oneSided: boolean,
): number | null {
  if (!oneSided || distances.length === 0) return null;
  const min = Math.min(...distances);
  const max = Math.max(...distances);
  if (min < MIN_BREAK_POINTS) return null;
  const points = Math.floor(min - (max - min) * LEAD_IN);
  return points > max * MIN_BREAK_SHARE ? points : null;
}

export interface BrokenScale {
  /** What the first part stands for. */
  points: number;
  /** Width of the first part and of the gap after it, in pixels. */
  first: number;
  gap: number;
}

export interface LineScale {
  broken: BrokenScale | null;
  /** A line's length in pixels. */
  length: (distance: number) => number;
}

export interface Side {
  /** Room for the longest line on this side, in pixels. */
  span: number;
  distances: number[];
}

/** One scale for both sides of the line, so equal distances draw equal lengths. */
export function lineScale(above: Side, below: Side, gap: number): LineScale {
  const all = [...above.distances, ...below.distances];
  const oneSided = above.distances.length === 0 || below.distances.length === 0;
  const points = breakPoints(all, oneSided);
  const max = Math.max(0, ...all);
  if (points === null) {
    const perPoint = Math.min(
      ...[above, below].map(({ span, distances }) => {
        const longest = Math.max(0, ...distances);
        return longest > 0 ? span / longest : Infinity;
      }),
    );
    return {
      broken: null,
      length: (distance) => (distance > 0 ? distance * perPoint : 0),
    };
  }
  const { span } = above.distances.length > 0 ? above : below;
  const first = Math.round(span * FIRST_PART_SHARE);
  return {
    broken: { points, first, gap },
    length: (distance) =>
      first +
      gap +
      ((distance - points) / Math.max(0.01, max - points)) *
        (span - first - gap),
  };
}
