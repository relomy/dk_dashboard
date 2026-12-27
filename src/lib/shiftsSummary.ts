import type { Digest, VipDigest } from "./shiftsDigest";
import { vipsByKey } from "./shiftsDigest";
import { lineupDiff } from "./shiftsDiff";
import { pointsMoveOf } from "./shiftsMoves";
import type {
  CrossingPath,
  LineupSlotDiff,
  Move,
  ShiftItem,
  VipShiftItem,
} from "./shiftsTypes";

/** What the Summary compares: its starting point, the latest build, and what moved between them. */
export interface ShiftsComparison {
  sport: string;
  from: Digest;
  to: Digest;
  items: ShiftItem[];
}

export interface SummaryVip {
  key: string;
  /** Whether the VIP has a shift since the starting point. */
  shifted: boolean;
  /** Set when the VIP crossed the cash line. */
  path?: CrossingPath;
  cashing: boolean;
  /** Points to cash, to 2 decimals (0 is level); null where unknown. */
  margin: Move<number | null>;
  points: Move<number | null>;
  rank: Move<number | null>;
  scored: number | null;
  /** The cash line's move over this VIP's own span. */
  lineChange: number | null;
  /** Players who scored, were revealed or gained a stats line since the starting point. */
  players: LineupSlotDiff[];
  /** The listed players' points, only when they add up to the VIP's; else null. */
  playersTotal: number | null;
}

const cents = (value: number) => Math.round(value * 100) / 100 + 0;

function marginOf(vip: VipDigest, digest: Digest): number | null {
  if (digest.contestState === "upcoming") return null;
  const { points } = digest.cashLine;
  const margin =
    vip.distanceToCash.points ??
    (vip.points === null || points === null ? null : vip.points - points);
  return margin === null ? null : cents(margin);
}

const difference = (from: number | null, to: number | null) => {
  const move = pointsMoveOf(from, to);
  return move === null ? null : cents(move);
};

function summaryVip(
  vip: VipDigest,
  prior: VipDigest | undefined,
  item: VipShiftItem | undefined,
  { from, to }: ShiftsComparison,
): SummaryVip {
  const margin = {
    from: prior ? marginOf(prior, from) : null,
    to: marginOf(vip, to),
  };
  const points = { from: prior?.points ?? null, to: vip.points };
  // The line under each VIP is their points less their distance to it: a VIP's own starting point can differ
  // from the Seen mark's cash line after a quick return.
  const lineAt = (score: number | null, over: number | null) =>
    score === null || over === null ? null : score - over;
  const scored = difference(points.from, points.to);
  const players = (
    prior ? lineupDiff(prior.players, vip.players).slots : []
  ).filter(
    (slot) =>
      !slot.locked.to &&
      ((slot.pointsMove ?? 0) !== 0 || slot.locked.from || slot.stats),
  );
  const total = cents(
    players.reduce((sum, slot) => sum + (slot.pointsMove ?? 0), 0),
  );
  return {
    key: vip.key,
    shifted: item !== undefined,
    path: item?.crossing?.path,
    cashing: vip.cashing,
    margin,
    points,
    rank: { from: prior?.rank ?? null, to: vip.rank },
    scored,
    lineChange: difference(
      lineAt(points.from, margin.from),
      lineAt(points.to, margin.to),
    ),
    players,
    playersTotal: players.length > 0 && total === scored ? total : null,
  };
}

const sizeOf = ({ margin }: SummaryVip) =>
  margin.from === null || margin.to === null
    ? 0
    : Math.abs(margin.to - margin.from);

const groupOf = (vip: SummaryVip) => (vip.path ? 0 : vip.shifted ? 1 : 2);

/** One row per VIP: crossings first, then by the size of the move in points to cash, then the unmoved. */
export function summaryVips(comparison: ShiftsComparison): SummaryVip[] {
  const priors = vipsByKey(comparison.from.vips);
  const items = new Map(
    comparison.items.flatMap((item) =>
      item.kind === "vip" ? [[item.vipKey, item] as const] : [],
    ),
  );
  return [...vipsByKey(comparison.to.vips).values()]
    .map((vip) =>
      summaryVip(vip, priors.get(vip.key), items.get(vip.key), comparison),
    )
    .sort(
      (a, b) =>
        groupOf(a) - groupOf(b) ||
        (groupOf(a) === 2 ? 0 : sizeOf(b) - sizeOf(a)),
    );
}
