// Where every dot and pin of the crowd sits. Pure: entries, cash line and width in, positions out.

/** The space above the pile for the VIPs' pins. */
export const PIN_AREA = 40;
export const PIN_SIZE = 24;
/** Pin centres are kept at least this far apart, so their rings never touch. */
const PIN_GAP = 26;
const MIN_PITCH = 5;
const MIN_HEIGHT = 64;
/** How much a column's distance from the score counts against its height. */
const SLOPE = 1.9;

export interface CrowdEntry {
  key: string;
  /** Null only before the start, when every entry is level. */
  score: number | null;
  /** The index into `LiveModel.vips` of the VIP this entry is, when they have a pin. */
  vip: number | null;
}

export interface CrowdInput {
  entries: CrowdEntry[];
  /** Null leaves the crowd without sides. */
  cashLine: number | null;
  /** Before the start: a level block with the VIPs spread along its top. */
  level: boolean;
  /** The lowest score the feed's standings reach, when they stop short of the field. */
  floor: number | null;
  width: number;
  /** A zoomed range; entries above it are placed off the right edge, out of sight. */
  zoom?: { low: number; high: number } | null;
  /** The least the drawing's height may be, so zooming in and out moves nothing below it. */
  minHeight?: number;
  /** Set where the line can move by zooming, so everything has to keep pace with it. */
  together?: boolean;
  maxPitch: number;
  maxHeight: number;
}

export interface CrowdDot {
  key: string;
  score: number | null;
  vip: number | null;
  /** At or above the cash line; null when there is none. */
  cashing: boolean | null;
  x: number;
  y: number;
}

export interface CrowdPin {
  vip: number;
  /** The pin's centre. */
  x: number;
  dotX: number;
  dotY: number;
}

export interface CrowdLayout {
  width: number;
  /** The whole drawing's height, pin area included. */
  height: number;
  pitch: number;
  dots: CrowdDot[];
  pins: CrowdPin[];
  lineX: number | null;
  /** Where the standings the feed holds begin; 0 when it holds them all. */
  bandEnd: number;
  low: number;
  high: number;
  /** A move to or from this layout takes every dot at once, keeping each on its side of the line. */
  together: boolean;
}

const cents = (value: number) => Math.round(value * 100) / 100;

interface Scale {
  columns: number;
  offset: number;
  low: number;
  high: number;
}

function column(score: number, { columns, low, high }: Scale): number {
  return Math.round(((score - low) / (high - low)) * (columns - 1));
}

function range({
  entries,
  cashLine,
  floor,
  zoom,
}: CrowdInput): Pick<Scale, "low" | "high"> {
  if (zoom) return { low: zoom.low, high: zoom.high };
  const scores = entries.flatMap(({ score }) =>
    score === null ? [] : [score],
  );
  if (cashLine !== null) scores.push(cashLine);
  if (scores.length === 0) return { low: 0, high: 1 };
  const low = Math.min(...scores) - (floor === null ? 0 : 2);
  const high = Math.max(...scores);
  return high > low ? { low, high } : { low: low - 0.5, high: low + 0.5 };
}

/** The first column of the cashing side, leaving room for whichever sides have entries. */
function lineColumn(input: CrowdInput, scale: Scale): number | null {
  const { cashLine, entries } = input;
  if (cashLine === null) return null;
  const below = entries.some((e) => e.score !== null && e.score < cashLine);
  const above = entries.some((e) => e.score !== null && e.score >= cashLine);
  return Math.min(
    Math.max(column(cashLine, scale), below ? 1 : 0),
    above ? scale.columns - 1 : scale.columns,
  );
}

interface Placed {
  entry: CrowdEntry;
  cashing: boolean | null;
  column: number;
  row: number;
}

function median(entries: CrowdEntry[]): number {
  const scores = entries.map(({ score }) => score ?? 0).sort((a, b) => a - b);
  return scores[scores.length >> 1] ?? 0;
}

/**
 * Each entry, nearest the cash line first, takes the column on its own side that is lowest and closest
 * to its score. VIPs go last, so they sit on the surface of the pile.
 */
function pile(
  input: CrowdInput,
  scale: Scale,
  entries: CrowdEntry[],
): Placed[] {
  const { cashLine, floor } = input;
  const line = lineColumn(input, scale);
  const from = floor === null ? 0 : column(floor, scale);
  const centre = cashLine ?? median(entries);
  const distance = (entry: CrowdEntry) =>
    Math.abs((entry.score ?? 0) - centre) || 0;
  const order = [...entries].sort(
    (a, b) =>
      Number(a.vip !== null) - Number(b.vip !== null) ||
      distance(a) - distance(b),
  );
  const heights = Array<number>(scale.columns).fill(0);
  return order.map((entry) => {
    const score = entry.score ?? centre;
    const cashing = cashLine === null ? null : score >= cashLine;
    let start = cashing === true && line !== null ? line : 0;
    let end = cashing === false && line !== null ? line : scale.columns;
    // Below the feed's lowest standing only a VIP can stand.
    if (entry.vip === null) start = Math.max(start, Math.min(from, end - 1));
    end = Math.max(end, start + 1);
    const target = Math.max(start, Math.min(end - 1, column(score, scale)));
    let best = target;
    let cost = Number.POSITIVE_INFINITY;
    for (let c = start; c < end; c++) {
      const next = heights[c] + Math.abs(c - target) * SLOPE;
      if (next < cost) {
        cost = next;
        best = c;
      }
    }
    return { entry, cashing, column: best, row: heights[best]++ };
  });
}

/** A level block, filled row by row, with the VIPs spread along its top row. */
function block(scale: Scale, entries: CrowdEntry[]): Placed[] {
  const { columns } = scale;
  const anonymous = entries.filter((entry) => entry.vip === null);
  const vips = entries.filter((entry) => entry.vip !== null);
  const total = entries.length;
  const taken = new Map<number, CrowdEntry>();
  vips.forEach((entry, index) => {
    const share =
      vips.length === 1 ? 0.5 : 0.2 + (0.6 * index) / (vips.length - 1);
    const wanted = Math.floor(share * Math.min(columns, total));
    let slot = wanted + Math.floor((total - 1 - wanted) / columns) * columns;
    while (taken.has(slot)) slot = (slot + total - 1) % total;
    taken.set(slot, entry);
  });
  let next = 0;
  return Array.from({ length: total }, (_, index) => ({
    cashing: null,
    column: index % columns,
    row: Math.floor(index / columns),
    entry: taken.get(index) ?? anonymous[next++],
  }));
}

/**
 * Pin centres nearest to their dots with at least `gap` between them, inside the width. Neighbours that
 * would collide move together, centred on their dots.
 */
export function spreadPins(wanted: number[], width: number): number[] {
  const half = PIN_SIZE / 2;
  const count = wanted.length;
  const gap =
    count < 2
      ? PIN_GAP
      : Math.min(PIN_GAP, (width - PIN_SIZE) / Math.max(1, count - 1));
  const order = wanted
    .map((x, index) => ({ x, index }))
    .sort((a, b) => a.x - b.x);
  const groups: Array<{ sum: number; size: number }> = [];
  order.forEach(({ x }, rank) => {
    let group = { sum: x - rank * gap, size: 1 };
    let previous = groups.at(-1);
    while (previous && previous.sum / previous.size >= group.sum / group.size) {
      group = {
        sum: previous.sum + group.sum,
        size: previous.size + group.size,
      };
      groups.pop();
      previous = groups.at(-1);
    }
    groups.push(group);
  });
  const limit = width - half - (count - 1) * gap;
  const bases = groups.flatMap(({ sum, size }) =>
    Array<number>(size).fill(Math.max(half, Math.min(limit, sum / size))),
  );
  const result = Array<number>(count);
  order.forEach(({ index }, rank) => {
    result[index] = bases[rank] + rank * gap;
  });
  return result;
}

function scaleAt(input: CrowdInput, pitch: number): Scale {
  const columns = Math.max(2, Math.floor(input.width / pitch));
  return {
    columns,
    offset: (input.width - columns * pitch) / 2,
    ...range(input),
  };
}

/** The largest dots whose tallest column fits; past the smallest the area grows rather than lose a dot. */
function fit(input: CrowdInput, entries: CrowdEntry[]) {
  for (let pitch = input.maxPitch; ; pitch--) {
    const scale = scaleAt(input, pitch);
    const placed = input.level
      ? block(scale, entries)
      : pile(input, scale, entries);
    const rows = placed.reduce((most, p) => Math.max(most, p.row + 1), 0);
    if (rows * pitch <= input.maxHeight || pitch <= MIN_PITCH)
      return { pitch, scale, placed, rows };
  }
}

export function layoutCrowd(input: CrowdInput): CrowdLayout {
  const out = (entry: CrowdEntry) =>
    !!input.zoom && entry.score !== null && entry.score > input.zoom.high;
  const { pitch, scale, placed, rows } = fit(
    input,
    input.entries.filter((entry) => !out(entry)),
  );
  const tall = rows * pitch + 4;
  const area = Math.max(
    MIN_HEIGHT,
    (input.minHeight ?? 0) - PIN_AREA - 1,
    rows * pitch > input.maxHeight ? tall : Math.min(input.maxHeight, tall),
  );
  const bottom = PIN_AREA + area;
  const dots = placed.map(({ entry, cashing, column: at, row }) => ({
    key: entry.key,
    score: entry.score,
    vip: entry.vip,
    cashing,
    x: scale.offset + at * pitch + pitch / 2,
    y: bottom - pitch / 2 - row * pitch,
  }));
  // Out of range, a dot waits past the right edge, so zooming out glides it in from there.
  const beyond = input.entries.filter(out).map((entry) => ({
    key: entry.key,
    score: entry.score,
    vip: entry.vip,
    cashing: input.cashLine === null ? null : true,
    x: Math.max(
      input.width + pitch,
      scale.offset + column(entry.score ?? 0, scale) * pitch + pitch / 2,
    ),
    y: bottom - pitch / 2,
  }));
  const vipDots = dots
    .filter((dot) => dot.vip !== null)
    .sort((a, b) => a.x - b.x || (a.vip ?? 0) - (b.vip ?? 0));
  const centres = spreadPins(
    vipDots.map((dot) => dot.x),
    input.width,
  );
  const line = input.level ? null : lineColumn(input, scale);
  return {
    width: input.width,
    height: bottom + 1,
    pitch,
    dots: [...dots, ...beyond],
    pins: [
      ...vipDots.map((dot, index) => ({
        vip: dot.vip ?? 0,
        x: centres[index],
        dotX: dot.x,
        dotY: dot.y,
      })),
      ...beyond.flatMap((dot) =>
        dot.vip === null
          ? []
          : [
              {
                vip: dot.vip,
                x: input.width + PIN_SIZE,
                dotX: dot.x,
                dotY: dot.y,
              },
            ],
      ),
    ],
    lineX: line === null ? null : scale.offset + line * pitch,
    bandEnd:
      input.floor === null
        ? 0
        : scale.offset + column(input.floor, scale) * pitch,
    low: scale.low,
    high: scale.high,
    together: !!input.together,
  };
}

/** The score under `x`, to 2 decimals, never on the other side of the drawn cash line from `x`. */
export function scoreAt(
  layout: CrowdLayout,
  x: number,
  cashLine: number | null,
): number {
  const { width, pitch, low, high, lineX } = layout;
  const columns = Math.max(2, Math.floor(width / pitch));
  const offset = (width - columns * pitch) / 2;
  const share = (x - offset - pitch / 2) / (pitch * (columns - 1));
  const score = cents(low + Math.max(0, Math.min(1, share)) * (high - low));
  if (cashLine === null || lineX === null) return score;
  return x >= lineX
    ? Math.max(score, cashLine)
    : Math.min(score, cents(cashLine - 0.01));
}
