import { formatPointsShort } from "./format";
import type { LiveModel, LivePoolPlayer } from "./liveModelTypes";
import { notRevealed, wholeShares } from "./ownershipPanel";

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
  /** Every VIP in the contest, with a lineup or not: "every" means all of them. */
  vipCount: number;
  /** A VIP has a lineup, or a spot in one, that we cannot see. */
  hidden: boolean;
  final: boolean;
  /** How the slate's ownership splits across games; empty with a single game. */
  games: Array<{ state: GameState; figure: number }>;
}

export type GameState = "done" | "playing" | "to come" | "no status";

export function holdingOf(player: LivePoolPlayer, vipCount: number): Holding {
  if (player.vipIndexes.length === 0) return "none";
  return player.vipIndexes.length >= vipCount ? "every" : "some";
}

function groupLabel(
  holding: Holding,
  vipCount: number,
  hidden: boolean,
  final: boolean,
) {
  if (holding === "none") {
    if (!hidden) return "on no VIP";
    return final ? "not shown" : "not showing";
  }
  if (vipCount === 1) return "on your VIP";
  return holding === "every" ? "on every VIP" : "on some VIPs";
}

/**
 * The slate's ownership by game state. An unrevealed player's game has not started, so hidden
 * ownership is still to come; a known player without a usable status is in none of the three. Empty
 * with one game, or with everything in one state.
 */
function gameShares(model: LiveModel): PlayerStripView["games"] {
  if (model.games.length < 2) return [];
  if (model.pool.every((player) => player.gameStatus === null)) return [];
  const own = (status: LivePoolPlayer["gameStatus"]) =>
    model.pool
      .filter((player) => player.gameStatus === status)
      .reduce((sum, player) => sum + (player.ownershipPct ?? 0), 0);
  const [done, playing, toCome, unknown] = [
    own("final"),
    own("in-progress"),
    own("pre-game"),
    own(null),
  ];
  const figures = wholeShares([
    done,
    playing,
    toCome + notRevealed(model, done + playing + toCome + unknown),
    unknown,
  ]);
  const states: GameState[] = ["done", "playing", "to come", "no status"];
  const shares = figures.flatMap((figure, index) => {
    const state = states[index];
    return figure === 0 || !state ? [] : [{ state, figure }];
  });
  return shares.length > 1 ? shares : [];
}

/**
 * Null where the panel keeps its earlier form: no VIP lineups, before the start, golf with a projected
 * cut, and a pool with nothing owned.
 */
export function playerStrip(model: LiveModel): PlayerStripView | null {
  const { pool, vips, contest } = model;
  const vipCount = vips.length;
  const lineups = vips.filter((vip) => vip.players.length > 0).length;
  if (lineups === 0 || contest.state === "upcoming") return null;
  if (model.liveGolf?.projectedCut) return null;

  const final = contest.state === "completed";
  const locked =
    !final &&
    !model.liveGolf &&
    vips.some((vip) => vip.players.some((player) => player.locked));
  const hidden = locked || lineups < vipCount;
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
      : [
          {
            holding,
            count,
            label: groupLabel(holding, vipCount, hidden, final),
          },
        ];
  });

  return {
    slices,
    groups,
    vipCount,
    hidden,
    final,
    games: gameShares(model),
  };
}

/**
 * What a player is costing the VIPs who lack them; zero until they score. Rounded, so that equal
 * products tie despite floating-point error.
 */
const threatScore = (slice: Slice) =>
  Math.round(slice.own * Math.max(0, slice.points ?? 0) * 1e4);

/**
 * The player the headline rests on, within the group and `eligible` (the chosen game and "Still to
 * play"; null for everyone): of those no VIP has, the biggest threat, else the most owned; then the
 * most owned on some VIPs, then on every VIP. Null when those leave nobody.
 */
export function restingSlice(
  view: PlayerStripView,
  group: Holding | null,
  eligible: ReadonlySet<string> | null,
): Slice | null {
  const wanted: readonly Holding[] = group
    ? [group]
    : ["none", "some", "every"];
  for (const holding of wanted) {
    const within = view.slices.filter(
      (each) => each.holding === holding && (eligible?.has(each.key) ?? true),
    );
    const [first] = within;
    if (!first) continue;
    if (holding !== "none") return first;
    // The slices run most owned first, so a tie keeps the more owned.
    return within.reduce(
      (best, each) => (threatScore(each) > threatScore(best) ? each : best),
      first,
    );
  }
  return null;
}

/** "38% owned"; a trace is "<1% owned", never zero. */
const sliceShare = (slice: Slice) =>
  `${slice.own < 1 ? "<1" : Math.round(slice.own)}% owned`;

const slicePoints = (slice: Slice) =>
  slice.points === null ? "" : `${formatPointsShort(slice.points)} pts`;

/** Which VIPs have the player the headline rests on, worded as the group buttons are. */
function restHolding(view: PlayerStripView, slice: Slice): string {
  if (slice.holding === "none") {
    if (!view.hidden) return "on no VIP";
    return `not ${view.final ? "shown" : "showing"} on any VIP`;
  }
  if (view.vipCount === 1) return "on your VIP";
  return slice.holding === "every" ? "on every VIP" : "on some VIPs";
}

/** Which VIPs have the player being read or kept, shown above the name. */
function holdLine(view: PlayerStripView, slice: Slice): string {
  const has = view.final ? "had" : "has";
  if (view.hidden && slice.holding === "none")
    return `No VIP ${view.final ? "showed" : "is showing"} this player`;
  if (slice.holding === "none") return `No VIP ${has} this player`;
  if (view.vipCount === 1) return `Your VIP ${has} this player`;
  if (slice.holding === "every") return `Every VIP ${has} this player`;
  // A count is kept short, so the line never wraps on a narrow phone.
  const on = `${slice.vips} of ${view.vipCount} VIPs`;
  if (!view.hidden) return `On ${on}`;
  return `${view.final ? "Showed" : "Showing"} on ${on}`;
}

export interface Headline {
  /** What the name is: "Biggest threat", "Most popular" or who has them; empty with nobody. */
  top: string;
  name: string;
  line: string;
  /** The slider's value, read out. */
  spoken: string;
}

const commaJoined = (...parts: string[]) => parts.filter(Boolean).join(", ");

/** The headline on a player nobody is reading: why they are the one named. */
function restHeadline(view: PlayerStripView, slice: Slice): Headline {
  const scoring = slice.holding === "none" && threatScore(slice) > 0;
  const biggest = view.final ? "Biggest miss" : "Biggest threat";
  const top = scoring ? biggest : "Most popular";
  const line = commaJoined(
    sliceShare(slice),
    scoring ? slicePoints(slice) : "",
    restHolding(view, slice),
  );
  return {
    top,
    name: slice.name,
    line,
    spoken: commaJoined(top, slice.name, line),
  };
}

/** The headline on a player being read or kept; read out name first, to step through them. */
function holdHeadline(view: PlayerStripView, slice: Slice): Headline {
  const top = holdLine(view, slice);
  const line = commaJoined(sliceShare(slice), slicePoints(slice));
  return {
    top,
    name: slice.name,
    line,
    spoken: commaJoined(slice.name, line, top),
  };
}

const nobody = (name: string, line: string): Headline => ({
  top: "",
  name,
  line,
  spoken: commaJoined(name, line),
});

/**
 * What the headline says: the player being read or kept, else the one it rests on. With neither, it
 * speaks of `listed`, the players the list holds: none, or only unowned ones.
 */
export function headline(
  view: PlayerStripView,
  named: Slice | undefined,
  resting: Slice | null,
  listed: ReadonlyArray<{ ownershipPct: number | null }>,
): Headline {
  if (named) return holdHeadline(view, named);
  if (resting) return restHeadline(view, resting);
  if (listed.length === 0)
    return nobody("No players match", "Clear a filter to see more");
  if (listed.every((player) => player.ownershipPct === 0))
    return nobody("Nobody owned", "Every player listed is at 0%");
  return nobody("No ownership to show", "Clear a filter to see more");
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

/** A group whose typical slice is this narrow has no room for the lines between them. */
const SOLID_PX = 3.5;

/** The groups drawn as one even shape, without lines between their slices. */
export function solidGroups(slices: Slice[], spans: Span[]): Set<Holding> {
  return new Set(
    HOLDINGS.filter((holding) => {
      const widths = spans
        .filter((_, index) => slices[index]?.holding === holding)
        .map((span) => span.width)
        .sort((a, b) => a - b);
      const median = widths[Math.floor(widths.length / 2)];
      return median !== undefined && median <= SOLID_PX;
    }),
  );
}
