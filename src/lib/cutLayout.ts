// How the golf cut panel fits its columns into a width: the size of the dots, and which of the figures
// have room.

export interface CutLayout {
  /** One column's width. */
  column: number;
  /** A dot's diameter, and the space above it. */
  dot: number;
  gap: number;
  /** The height of the columns, above the score axis. */
  pile: number;
  /** Rows the chances are staggered over, so that neighbours do not collide. */
  chanceRows: number;
  /** Which chances carry a "%". */
  percentOn: "all" | "likeliest" | "none";
  /** Every how many scores the axis is labelled, counting from the likeliest. */
  labelEvery: number;
}

/** The largest dot, and the tallest a pile grows before all the dots shrink. */
const PHONE = { dot: 18, tallest: 168 };
const DESKTOP = { dot: 24, tallest: 220 };
const GAP = 3;
const SHORTEST = 96;
/** The room a two-digit chance, one with "%", and a score such as "−12" need. */
const CHANCE_PX = 18;
const PERCENT_PX = 30;
const LIKELIEST_PERCENT_PX = 22;
const SCORE_PX = 24;

export function cutLayout(
  { columns, most }: { columns: number; most: number },
  width: number,
  isPhone: boolean,
): CutLayout {
  const size = isPhone ? PHONE : DESKTOP;
  const column = width / columns;
  let dot = Math.max(1, Math.min(column - GAP, size.dot));
  let gap = GAP;
  if (most * (dot + gap) > size.tallest) {
    const step = size.tallest / most;
    gap = Math.min(GAP, step / 6);
    dot = Math.min(dot, step - gap);
  }
  return {
    column,
    dot,
    gap,
    pile: Math.max(SHORTEST, most * (dot + gap) + 4),
    chanceRows: Math.ceil(CHANCE_PX / column),
    percentOn:
      column >= PERCENT_PX
        ? "all"
        : column >= LIKELIEST_PERCENT_PX
          ? "likeliest"
          : "none",
    labelEvery: Math.ceil(SCORE_PX / column),
  };
}
