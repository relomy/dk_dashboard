import { formatPointsShort } from "./format";
import { isGolfSport } from "./liveGolf";
import type { LiveModel, LivePoolPlayer } from "./liveModelTypes";
import { wholeShares } from "./ownershipPanel";

// The phone's Players panel: one slice per owned player, grouped by how many VIPs have them.

export type Holding = "every" | "some" | "none";

const HOLDINGS: readonly Holding[] = ["every", "some", "none"];

export interface Slice {
  key: string;
  name: string;
  /** Ownership in percent, above zero. */
  own: number;
  points: number | null;
  /** Points against the pool's highest scorer; null while nobody has points. */
  fill: number | null;
  holding: Holding;
  vips: number;
}

export interface GroupCount {
  holding: Holding;
  count: number;
  label: string;
}

export interface PlayerStripView {
  /** Left to right: by holding, then most owned first. */
  slices: Slice[];
  /** The groups that have a player. */
  groups: GroupCount[];
  vipCount: number;
  /** A VIP has a lineup spot DraftKings has not revealed. */
  hidden: boolean;
  final: boolean;
  /** How the slate's ownership splits across games; empty with a single game. */
  games: Array<{ state: GameState; figure: number }>;
}

export type GameState = "done" | "playing" | "to come";

export function holdingOf(player: LivePoolPlayer, vipCount: number): Holding {
  if (player.vipIndexes.length === 0) return "none";
  return player.vipIndexes.length >= vipCount ? "every" : "some";
}

function groupLabel(holding: Holding, vipCount: number, hidden: boolean) {
  if (holding === "none") return hidden ? "not showing" : "on no VIP";
  if (vipCount === 1) return "on your VIP";
  return holding === "every" ? "on every VIP" : "on some VIPs";
}

/** Slots × 100 less what the pool holds: the ownership DraftKings has not revealed. */
function unrevealedOwnership(model: LiveModel, owned: number): number {
  const slots = Math.max(0, ...model.vips.map((vip) => vip.players.length));
  return Math.max(0, slots * 100 - owned);
}

/**
 * The slate's ownership by game state. An unrevealed player's game has not started, so hidden
 * ownership is still to come. Empty with one game, or with everything in one state.
 */
function gameShares(
  model: LiveModel,
  hidden: boolean,
): PlayerStripView["games"] {
  if (model.games.length < 2) return [];
  if (model.pool.every((player) => player.gameStatus === null)) return [];
  const own = (status: LivePoolPlayer["gameStatus"]) =>
    model.pool
      .filter((player) => player.gameStatus === status)
      .reduce((sum, player) => sum + (player.ownershipPct ?? 0), 0);
  const [done, playing, toCome] = [
    own("final"),
    own("in-progress"),
    own("pre-game"),
  ];
  const figures = wholeShares([
    done,
    playing,
    toCome + (hidden ? unrevealedOwnership(model, done + playing + toCome) : 0),
  ]);
  const states: GameState[] = ["done", "playing", "to come"];
  const shares = figures.flatMap((figure, index) => {
    const state = states[index];
    return figure === 0 || !state ? [] : [{ state, figure }];
  });
  return shares.length > 1 ? shares : [];
}

/**
 * Null where the panel keeps its earlier form: no VIPs, before the start, golf with a projected cut,
 * and a pool with nothing owned.
 */
export function playerStrip(model: LiveModel): PlayerStripView | null {
  const { pool, vips, contest, sport } = model;
  const vipCount = vips.length;
  if (vipCount === 0 || contest.state === "upcoming") return null;
  if (model.liveGolf?.projectedCut) return null;

  const final = contest.state === "completed";
  const hidden =
    !final &&
    !isGolfSport(sport) &&
    vips.some((vip) => vip.players.some((player) => player.locked));
  const top = Math.max(0, ...pool.map((player) => player.points ?? 0));
  const slices = pool
    .flatMap((player): Slice[] => {
      const own = player.ownershipPct;
      if (own === null || own <= 0) return [];
      const points = player.gameStatus === "pre-game" ? null : player.points;
      return [
        {
          key: player.key,
          name: player.name,
          own,
          points,
          fill: top > 0 ? Math.max(0, points ?? 0) / top : null,
          holding: holdingOf(player, vipCount),
          vips: player.vipIndexes.length,
        },
      ];
    })
    .sort(
      (a, b) =>
        HOLDINGS.indexOf(a.holding) - HOLDINGS.indexOf(b.holding) ||
        b.own - a.own,
    );
  if (slices.length === 0) return null;

  const groups = HOLDINGS.flatMap((holding) => {
    const count = pool.filter(
      (player) => holdingOf(player, vipCount) === holding,
    ).length;
    return count === 0
      ? []
      : [{ holding, count, label: groupLabel(holding, vipCount, hidden) }];
  });

  return {
    slices,
    groups,
    vipCount,
    hidden,
    final,
    games: gameShares(model, hidden),
  };
}

/**
 * The player the headline rests on: the most owned that no VIP has, then some, then every, within the
 * group and `eligible` (the chosen game and "Still to play"; null for everyone). With nobody left, it
 * is the whole pool's.
 */
export function restingSlice(
  view: PlayerStripView,
  group: Holding | null,
  eligible: ReadonlySet<string> | null,
): Slice | null {
  const wanted: readonly Holding[] = group
    ? [group]
    : ["none", "some", "every"];
  const firstOf = (holdings: readonly Holding[], only: typeof eligible) => {
    for (const holding of holdings) {
      const slice = view.slices.find(
        (each) => each.holding === holding && (only?.has(each.key) ?? true),
      );
      if (slice) return slice;
    }
    return null;
  };
  return firstOf(wanted, eligible) ?? firstOf(["none", "some", "every"], null);
}

/** "38%"; a trace is "<1%", never zero. */
export const sliceShare = (slice: Slice) =>
  slice.own < 1 ? "<1" : String(Math.round(slice.own));

export const sliceTitle = (slice: Slice) =>
  slice.points === null
    ? slice.name
    : `${slice.name}, ${formatPointsShort(slice.points)} pts`;

/** The line under the name while the headline rests. */
export function restLine(view: PlayerStripView, slice: Slice): string {
  const lead = "Most popular player";
  if (slice.holding === "none") {
    if (view.hidden) return `${lead} no VIP is showing`;
    return `${lead} no VIP ${view.final ? "had" : "has"}`;
  }
  if (view.vipCount === 1) return `${lead} on your VIP`;
  return `${lead} on ${slice.holding === "every" ? "every VIP" : "some VIPs"}`;
}

/** The line under a player being read or kept. */
export function holdLine(view: PlayerStripView, slice: Slice): string {
  const has = view.final ? "had" : "has";
  if (view.hidden) {
    if (slice.holding === "none") return "No VIP is showing this player";
  }
  if (slice.holding === "none") return `No VIP ${has} this player`;
  if (view.vipCount === 1) return `Your VIP ${has} this player`;
  if (slice.holding === "every") return `Every VIP ${has} this player`;
  const some = `${slice.vips} of ${view.vipCount} VIPs`;
  if (view.hidden)
    return `${some} ${slice.vips === 1 ? "is" : "are"} showing this player`;
  if (view.final) return `${some} had this player`;
  return `${some} ${slice.vips === 1 ? "has" : "have"} this player`;
}

/** The room between two groups of slices. */
export const GROUP_GAP = 5;
const MIN_SLICE = 3;

export interface Span {
  left: number;
  width: number;
}

/**
 * Where each slice sits in `width` pixels: proportional to ownership, but never under a minimum, so
 * every slice stays visible and can be reached.
 */
export function sliceSpans(slices: Slice[], width: number): Span[] {
  const gaps = new Set(slices.map((slice) => slice.holding)).size - 1;
  const room = Math.max(0, width - gaps * GROUP_GAP);
  const min = Math.min(MIN_SLICE, room / Math.max(1, slices.length));
  const thin = new Set<number>();
  let scale = 0;
  // Each pass pins the slices the scale would leave under the minimum, until none is left.
  for (;;) {
    const owned = slices.reduce(
      (sum, slice, index) => (thin.has(index) ? sum : sum + slice.own),
      0,
    );
    scale = owned > 0 ? (room - thin.size * min) / owned : 0;
    const before = thin.size;
    slices.forEach((slice, index) => {
      if (slice.own * scale < min) thin.add(index);
    });
    if (thin.size === before) break;
  }
  let left = 0;
  return slices.map((slice, index) => {
    const before = slices[index - 1];
    if (before && before.holding !== slice.holding) left += GROUP_GAP;
    const span = { left, width: thin.has(index) ? min : slice.own * scale };
    left += span.width;
    return span;
  });
}

/** The slice nearest a point across the strip. */
export function sliceAt(spans: Span[], x: number): number {
  let best = 0;
  let distance = Infinity;
  spans.forEach(({ left, width }, index) => {
    const off = x < left ? left - x : x > left + width ? x - left - width : 0;
    if (off < distance) {
      best = index;
      distance = off;
    }
  });
  return best;
}
