// When the phone's crowd zooms in around the cash line, and over what range. A few high scores can
// squash everyone else to the left; the zoom leaves only those out. Pure.

/** The most entries a zoom leaves out, as a share of those drawn. */
const MOST_OUT = 0.1;
/** How much wider leaving them out must make the rest. */
const WIDER = 1.5;
// A crowd already on screen keeps what it has until the rule clearly flips, so refreshes near a limit
// don't move it back and forth.
const STILL_MOST_OUT = 0.12;
const STILL_WIDER = 1.35;
const NEWLY_WIDER = 1.65;
/** Room above the highest entry in range, as a share of the range, so a refresh rarely outgrows it. */
const HEADROOM = 0.08;
/** Room under the lowest score where the feed's standings stop short of the field. */
const FLOOR_ROOM = 2;

export interface ZoomRange {
  low: number;
  high: number;
}

export interface ZoomInput {
  entries: Array<{ key: string; score: number | null; vip?: number | null }>;
  cashLine: number | null;
  /** Before the start. */
  level: unknown;
  /** Set when the standings stop short of the field. */
  cut: unknown;
}

/** How far the rule must be from a limit: tighter to start zooming, looser to keep it. */
interface Limits {
  mostOut: number;
  wider: number;
}

const OPENING: Limits = { mostOut: MOST_OUT, wider: WIDER };
const KEEPING: Limits = { mostOut: STILL_MOST_OUT, wider: STILL_WIDER };
const RETURNING: Limits = { mostOut: MOST_OUT, wider: NEWLY_WIDER };

/** The VIP or Train the zoom must keep in range. */
export interface ZoomSelection {
  id: string;
  score: number | null;
}

export interface HeldZoom {
  /** Null where zooming would not help. */
  range: ZoomRange | null;
  /** The entries above the range, by key. */
  out: ReadonlySet<string>;
  selection: string;
  /** Whether the selection is what set the range, so another selection may zoom closer. */
  raised: boolean;
  /** The limits the range was judged at: the ones a zoom the selection prevents comes back at. */
  limits: Limits;
  /** Before the start or with no cash line, so there was nothing to judge. */
  unjudged: boolean;
}

interface Field {
  scores: number[];
  cashLine: number;
  low: number;
  full: number;
}

function fieldOf({ entries, cashLine, level, cut }: ZoomInput): Field | null {
  const scores = entries.flatMap(({ score }) =>
    score === null ? [] : [score],
  );
  if (level || cashLine === null || scores.length === 0) return null;
  return {
    scores: scores.sort((a, b) => b - a),
    cashLine,
    low: Math.min(cashLine, ...scores) - (cut ? FLOOR_ROOM : 0),
    full: Math.max(cashLine, scores[0]),
  };
}

/**
 * The range that leaves out only high scores, at the widest gap among the cuts that are worth making;
 * null when none is. It always holds `least`.
 */
function cutAt(
  { scores, low, full }: Field,
  least: number,
  { mostOut, wider }: Limits,
): ZoomRange | null {
  const most = Math.floor(scores.length * mostOut);
  let best: (ZoomRange & { gap: number }) | null = null;
  for (let out = 1; out <= most; out++) {
    const above = scores[out - 1];
    const top = Math.max(least, scores[out] ?? least);
    const gap = above - top;
    // A tie can't be split, and nothing at or under `least` can be left out.
    if (gap <= 0 || top <= low) continue;
    const high = top + Math.min((top - low) * HEADROOM, gap / 2);
    if ((full - low) / (high - low) < wider) continue;
    if (best && gap <= best.gap) continue;
    best = { low, high, gap };
  }
  return best && { low: best.low, high: best.high };
}

function fresh(
  input: ZoomInput,
  { id, score }: ZoomSelection,
  limits: Limits,
): HeldZoom {
  const field = fieldOf(input);
  if (!field)
    return {
      range: null,
      out: new Set(),
      selection: id,
      raised: false,
      limits,
      unjudged: true,
    };
  const least = Math.max(field.cashLine, score ?? field.cashLine);
  const range = cutAt(field, least, limits);
  const unselected = cutAt(field, field.cashLine, limits);
  return {
    range,
    out: new Set(
      input.entries.flatMap((entry) =>
        range && (entry.score ?? -Infinity) > range.high ? [entry.key] : [],
      ),
    ),
    selection: id,
    raised: range?.high !== unselected?.high,
    limits,
    unjudged: false,
  };
}

/** Whether there is a line to zoom to and the contest is under way. */
export function judgeable(input: ZoomInput): boolean {
  return fieldOf(input) !== null;
}

/** Whether nothing in the held range has left it, and the rule has not clearly flipped. */
function stillHolds(
  input: ZoomInput,
  selected: number | null,
  { range, out }: HeldZoom,
): boolean {
  const field = fieldOf(input);
  if (!field || !range) return false;
  const { low, high } = range;
  const { cashLine, scores, full } = field;
  if (cashLine < low || cashLine > high) return false;
  if (selected !== null && selected > high) return false;
  let above = 0;
  for (const { key, score } of input.entries) {
    if (score === null) continue;
    if (score < low || (score > high && !out.has(key))) return false;
    if (score > high) above++;
  }
  return (
    above > 0 &&
    above <= Math.floor(scores.length * STILL_MOST_OUT) &&
    (full - field.low) / (high - low) >= STILL_WIDER
  );
}

/** The zoom for this crowd, given the one on screen. Returns `held` itself when nothing changes. */
export function holdZoom(
  input: ZoomInput,
  selection: ZoomSelection,
  held: HeldZoom | null,
): HeldZoom {
  // A crowd that has only just got a line or started opens as a new one does.
  if (!held || held.unjudged) {
    const next = fresh(input, selection, OPENING);
    return held && next.unjudged ? held : next;
  }
  // A refresh with no line to judge by leaves the zoom standing for the next one.
  if (!judgeable(input)) return held;
  const switched = selection.id !== held.selection;
  // On the full range a switch zooms only as a flip back would, unless the old selection was in the way.
  if (switched && !held.range)
    return fresh(input, selection, held.raised ? held.limits : RETURNING);
  // Leaving the selection that set the range may let the zoom come closer.
  if (switched && held.raised) {
    const closer = fresh(input, selection, KEEPING);
    if (closer.range) return closer;
  }
  if (stillHolds(input, selection.score, held))
    return switched ? { ...held, selection: selection.id } : held;
  // Something left the range or the rule flipped: fit again, still counting as zoomed.
  if (held.range) return fresh(input, selection, KEEPING);
  const next = fresh(input, selection, RETURNING);
  if (next.range) return next;
  // Still on the full range. Note whether it is still the selection that keeps it there.
  const prevented = held.raised ? fresh(input, selection, held.limits) : next;
  const raised = !prevented.range && prevented.raised;
  return raised === held.raised ? held : { ...held, raised, limits: RETURNING };
}
