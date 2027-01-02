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
  /** Negative when empty rows sit above the first, to keep paid rows level with the result's foot. */
  start: number;
  rows: PictureRow[];
  /** Entries ranked above and below the rows shown. */
  above: number;
  below: number;
}

/** Rows needed under the last paid row for the tools in the corner. */
const TOOL_ROWS = 8;

/** The height of the picture beside its result, before it grows to the window or the result. */
export const MIN_HEIGHT = 740;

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

/** From the first row to the last screenful, without leaving the list. */
function clampStart(start: number, total: number, count: number): number {
  return Math.max(0, Math.min(total - count, start));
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
    // Too few paid rows to fill the space beside the result: leave it empty above them.
    if (split < headlineRows && split < rows.length) {
      return split - headlineRows;
    }
    return above < headlineRows / 2 ? split : split - headlineRows;
  }
  if (below > 0 && below < TOOL_ROWS) {
    // The list's last rows can't be left off: keep them, with empty rows under them instead.
    const last = start >= rows.length - count;
    return below < TOOL_ROWS / 2 && !last
      ? split - count
      : split - count + TOOL_ROWS;
  }
  return start;
}

/** Where a picture asked to open at `wanted` does open. */
function settle(wanted: number, rows: PictureRow[], frame: Frame): number {
  const { count, stacked, headlineRows } = frame;
  const start = clampStart(wanted, rows.length, count);
  if (stacked) return start;
  const cleared = clearOfOverlays(start, rows, frame);
  const split = splitOf(rows);
  // Empty rows are left above the first, or under the last, where clearing needs them.
  if (cleared < 0 && split > 0 && cleared === split - headlineRows) {
    return cleared;
  }
  if (split < rows.length && cleared === split - count + TOOL_ROWS) {
    return Math.max(0, cleared);
  }
  return clampStart(cleared, rows.length, count);
}

export function showRows(rows: PictureRow[], view: View, frame: Frame): Shown {
  const { count } = frame;
  const wanted =
    view.kind === "page"
      ? view.start
      : view.kind === "entry"
        ? rows.findIndex((row) => row.indexes.includes(view.index)) -
          Math.floor(count / 2)
        : homeStart(rows, frame);
  let start = clampStart(wanted, rows.length, count);
  const settled = settle(wanted, rows, frame);
  // The row this view is about must not be pushed off by clearing the overlays.
  const anchor =
    view.kind === "page"
      ? -1
      : rows.findIndex((row) =>
          view.kind === "entry" ? row.indexes.includes(view.index) : row.best,
        );
  const holds = (at: number) => anchor >= at && anchor < at + count;
  if (anchor < 0 || holds(settled)) {
    start = settled;
  } else if (!frame.stacked) {
    // Else show only rows below the line: the result then moves to the empty side.
    const under = settle(
      Math.max(splitOf(rows), anchor - Math.floor(count / 2)),
      rows,
      frame,
    );
    if (holds(under)) start = under;
  }
  const shown = rows.slice(Math.max(0, start), start + count);
  const last = shown.at(-1);
  const total = rows.reduce((sum, row) => sum + row.size, 0);
  return {
    start,
    rows: shown,
    above: shown[0]?.before ?? 0,
    below: last ? total - last.before - last.size : 0,
  };
}

/**
 * Where the next page up or down opens. It always joins or overlaps the rows shown now, so that
 * paging from one end to the other shows every row.
 */
export function pageStart(
  rows: PictureRow[],
  shown: Shown,
  frame: Frame,
  up: boolean,
): number {
  const { count } = frame;
  const first = Math.max(0, shown.start);
  const end = first + shown.rows.length;
  // A few rows carry over, so the reader keeps their place.
  const step = Math.max(1, shown.rows.length - 3);
  const target = shown.start + (up ? -step : step);
  let best: number | null = null;
  for (let reach = 1; reach <= count; reach += 1) {
    const start = settle(shown.start + (up ? -reach : reach), rows, frame);
    const newFirst = Math.max(0, start);
    const joins = up
      ? newFirst < first && start + count >= first
      : start > shown.start && newFirst <= end;
    if (!joins) continue;
    if (best === null || Math.abs(start - target) < Math.abs(best - target)) {
      best = start;
    }
  }
  // Nowhere clear of the result joins on: showing every row matters more.
  return best ?? clampStart(target, rows.length, count);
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

const STACKED_ROWS = { min: 9, max: 19 };

/** Room under the result for the tools, which share its side when every row shown is on one side. */
const TOOLS_HEIGHT = 134;

/** The picture's height beside its result; stacked, it is as tall as its rows. */
export function pictureHeight({
  viewport,
  pictureTop,
  headlineFoot,
}: Measure): number {
  return Math.max(
    MIN_HEIGHT,
    viewport - pictureTop,
    headlineFoot + TOOLS_HEIGHT,
  );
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
    viewport - pictureTop - (broken ? 56 : 36) - 36 - (replay ? 64 : 12);
  const rows = Math.floor((spare - 42) / ROW_HEIGHT) + 1;
  return {
    stacked,
    count: Math.max(STACKED_ROWS.min, Math.min(STACKED_ROWS.max, rows)),
    headlineRows: 0,
  };
}
