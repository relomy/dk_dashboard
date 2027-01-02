/** Which rows are on screen. */
import type { PictureRow } from "./rows";

export const ROW_HEIGHT = 26;

export interface Frame {
  /** How many rows fit. */
  count: number;
  /** One column, as on phones: the result sits above the picture and nothing overlaps it. */
  stacked: boolean;
  /** Rows the result beside the picture covers; 0 when stacked. */
  headlineRows: number;
}

/** What to show: where it opens, an entry found by name or in the user's list, or a page. */
export type View =
  | { kind: "home" }
  | { kind: "entry"; index: number }
  | { kind: "page"; start: number; picked: number | null };

export interface Shown {
  start: number;
  rows: PictureRow[];
  /** Entries ranked above and below the rows shown. */
  above: number;
  below: number;
}

/** Rows needed under the last paid row for the tools in the corner. */
const TOOL_ROWS = 8;

const clampStart = (start: number, total: number, count: number) =>
  Math.max(0, Math.min(total - count, start));

/** The first row below the cash line, or the number of rows when none is. */
function splitOf(rows: PictureRow[]): number {
  const found = rows.findIndex((row) => !row.cashed);
  return found < 0 ? rows.length : found;
}

function homeStart(rows: PictureRow[], { count, stacked }: Frame): number {
  const split = splitOf(rows);
  const mine = rows.findIndex((row) => row.best);
  if (mine < 0) return split - Math.floor(count / 2);
  if (stacked) {
    if (rows.filter((row) => row.mine).length > 1) return mine - 3;
    // A close finish keeps the cash line in view when the user's row can stay with it.
    const lowest = Math.max(split - count + 3, mine - count + 2);
    const highest = Math.min(split - 3, mine - 1);
    const middle = mine - Math.floor(count / 2);
    return lowest <= highest
      ? Math.max(lowest, Math.min(highest, middle))
      : middle;
  }
  // On desktop the user's row sits under the line's first rows when both fit, else half way down.
  const near = clampStart(Math.min(split - 15, mine - 3), rows.length, count);
  const together =
    split >= near && split <= near + count && mine < near + count;
  return together ? near : mine - 12;
}

/** Keeps the result clear of rows below the line, and the tools clear of rows above it. */
function clearOfOverlays(
  start: number,
  rows: PictureRow[],
  { count, headlineRows }: Frame,
): number {
  const split = splitOf(rows);
  const above = split - start;
  const below = start + count - split;
  if (above > 0 && above < headlineRows) {
    return above < headlineRows / 2 ? split : split - headlineRows;
  }
  if (below > 0 && below < TOOL_ROWS) {
    return below < TOOL_ROWS / 2 ? split - count : split - count + TOOL_ROWS;
  }
  return start;
}

export function showRows(rows: PictureRow[], view: View, frame: Frame): Shown {
  const { count, stacked } = frame;
  const wanted =
    view.kind === "page"
      ? view.start
      : view.kind === "entry"
        ? rows.findIndex((row) => row.indexes.includes(view.index)) -
          Math.floor(count / 2)
        : homeStart(rows, frame);
  let start = clampStart(wanted, rows.length, count);
  if (!stacked) {
    const cleared = clampStart(
      clearOfOverlays(start, rows, frame),
      rows.length,
      count,
    );
    // The row this view is about must not be pushed off by clearing the overlays.
    const anchor =
      view.kind === "page"
        ? -1
        : rows.findIndex((row) =>
            view.kind === "entry" ? row.indexes.includes(view.index) : row.best,
          );
    const held = anchor < 0 || (anchor >= cleared && anchor < cleared + count);
    if (held) start = cleared;
  }
  const shown = rows.slice(start, start + count);
  const last = shown.at(-1);
  const total = rows.reduce((sum, row) => sum + row.size, 0);
  return {
    start,
    rows: shown,
    above: shown[0]?.before ?? 0,
    below: last ? total - last.before - last.size : 0,
  };
}

export interface Measure {
  stacked: boolean;
  /** The window's height. */
  viewport: number;
  /** Where the picture starts down the page. */
  pictureTop: number;
  /** The foot of the result, from the picture's top; used beside it. */
  headlineFoot: number;
  /** A Replay control sits under the stacked picture. */
  replay: boolean;
}

/** The least height of the picture beside its result. */
const MIN_HEIGHT = 740;
const STACKED_ROWS = { min: 9, max: 19 };

/** The picture's height beside its result; stacked, it is as tall as its rows. */
export function pictureHeight({ viewport, pictureTop }: Measure): number {
  return Math.max(MIN_HEIGHT, viewport - pictureTop);
}

/** How many rows fit. A stacked picture keeps the Replay control on the first screen. */
export function frameFor(measure: Measure, broken: boolean): Frame {
  const { stacked, viewport, pictureTop, headlineFoot, replay } = measure;
  if (!stacked) {
    const room = pictureHeight(measure) - 72 - 48;
    return {
      stacked,
      count: Math.floor(room / ROW_HEIGHT) + 1,
      headlineRows: Math.max(
        TOOL_ROWS,
        Math.ceil((headlineFoot - 58) / ROW_HEIGHT),
      ),
    };
  }
  // The room above the first row (more with a break's label), below the last, and under the picture.
  const spare =
    viewport - pictureTop - (broken ? 52 : 32) - 36 - (replay ? 64 : 12);
  const rows = Math.floor((spare - 42) / ROW_HEIGHT) + 1;
  return {
    stacked,
    count: Math.max(STACKED_ROWS.min, Math.min(STACKED_ROWS.max, rows)),
    headlineRows: 0,
  };
}
