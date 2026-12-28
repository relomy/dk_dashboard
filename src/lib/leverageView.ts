import { formatPoints } from "./format";
import { leverageRows, type LeverageRow } from "./leverage";
import type {
  LiveLineupPlayer,
  LiveModel,
  LivePoolPlayer,
  LiveSwingPlayer,
  LiveVip,
} from "./liveModelTypes";
import { isSamePlayer } from "./livePlayers";
import type { Fact } from "./panelFacts";
import { baseSport } from "./playerCard";

// What the Leverage view and the desktop rail both say: whether there is anything to compare, how a VIP
// stands against the field, and which swing players the lineup in focus has.

export const GOLF_NOTE = "Golf has no swing players or field average.";
export const GOLF_REASON = "Its feed doesn't say who has finished.";
export const NO_FEED_NOTE =
  "Swing players and the field average aren't in this contest's feed.";
export const NO_SWING_FEED_NOTE =
  "Swing players aren't in this contest's feed.";
export const NO_FIELD_NOTE = "The field average isn't in this contest's feed.";
export const NO_SWING_NOTE = "No swing players right now.";
export const NO_VIPS_NOTE = "No VIPs to compare with the field.";
export const FINAL_NOTE =
  "No ownership left. Every game is final, so nothing can swing.";

/** A figure without decimals when it has none: PMR reads "369", or "369.3". */
export function formatFigure(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** Ownership left as a whole percentage, the size of the figures the view leads with. */
export const wholePct = (pct: number) => `${Math.round(pct)}%`;

/** Nothing can swing once the contest is over, or every player in the pool is final. */
export function isAllFinal({ contest, pool }: LiveModel): boolean {
  return (
    contest.state === "completed" ||
    (pool.length > 0 && pool.every((player) => player.gameStatus === "final"))
  );
}

/**
 * What there is to show: golf never gets swing players or a field average, nothing is open before the
 * start or can swing once everything is final, and a feed may send neither figure.
 */
export function leverageState(
  model: LiveModel,
): "golf" | "upcoming" | "final" | "no-feed" | "compare" {
  const sport = baseSport(model.sport);
  if (sport === "golf" || sport === "pga") return "golf";
  if (model.contest.state === "upcoming") return "upcoming";
  if (isAllFinal(model)) return "final";
  const noField =
    model.fieldOwnershipRemaining === null &&
    leverageRows(model).rows.every((row) => row.field === null);
  return noField && model.threat.availability === "unavailable"
    ? "no-feed"
    : "compare";
}

export interface Verdict {
  kind: "chalkier" | "rarer" | "level";
  /** Ownership points between the VIP and the field, rounded. */
  difference: number;
}

/** More ownership left than the field is chalkier; under half a point either way is level. */
export function verdictOf(own: number, field: number): Verdict {
  // Cleared of float noise first, so a gap of exactly half a point is not level.
  const gap = Math.round((own - field) * 100) / 100;
  if (Math.abs(gap) < 0.5) return { kind: "level", difference: 0 };
  return {
    kind: gap > 0 ? "chalkier" : "rarer",
    difference: Math.round(Math.abs(gap)),
  };
}

/** A tab's second line; without a field average it can only say what is left. */
export function leverageWord({ own, field }: LeverageRow): string {
  if (own === null) return "–";
  if (field === null) return `${wholePct(own)} left`;
  const { kind, difference } = verdictOf(own, field);
  return kind === "level" ? "Level" : `${difference} ${kind}`;
}

export function verdictSentence(
  kind: Verdict["kind"],
  name: string,
  locked: number,
  partial: boolean,
): string {
  const sentence = {
    chalkier: `Many entries share ${name}'s remaining players, so they mostly move with the pack.`,
    rarer: `Fewer entries share ${name}'s remaining players, so they can still pull away or fall behind.`,
    level: `${name}'s remaining players are about as common as the field's.`,
  }[kind];
  if (locked > 0) {
    const slots =
      locked === 1 ? "1 locked slot isn't" : `${locked} locked slots aren't`;
    return `${sentence} ${slots} counted.`;
  }
  return partial ? `${sentence} Some slots aren't counted.` : sentence;
}

const START_WORD: Record<string, string> = {
  nfl: "kickoff",
  cfb: "kickoff",
  soc: "kickoff",
  nba: "tip-off",
  mlb: "first pitch",
};

/** When the view opens, in the sport's own word for the start. */
export function opensText(sport: string): string {
  const start = START_WORD[sport];
  return start
    ? `Leverage opens at ${start}, when lineups are revealed.`
    : "Leverage opens when games start and lineups are revealed.";
}

export function leverageFacts(
  model: LiveModel,
  vip: LiveVip | null,
  /** Put the cash line beside the below-cash count, where no top bar shows it. */
  withCashLine = false,
): Fact[] {
  const summary =
    model.nonCashing.availability === "available"
      ? model.nonCashing.data
      : null;
  const fact = (label: string, value: string | null, sub: string): Fact => ({
    label,
    value,
    sub: value === null ? "not in feed" : sub,
  });
  const below = fact(
    "Below cash",
    summary?.entriesNotCashing.toLocaleString("en-US") ?? null,
    "entries",
  );
  const { points } = model.cashLine;
  return [
    withCashLine && below.value !== null && points !== null
      ? {
          ...below,
          sub: `cash ${formatPoints(points)}`,
          cashLineFor: "entries",
        }
      : below,
    fact(
      "Their PMR",
      summary ? formatFigure(summary.avgPmrRemaining) : null,
      "average",
    ),
    ...(vip
      ? [fact(vip.name, vip.pmr === null ? null : formatFigure(vip.pmr), "PMR")]
      : []),
  ];
}

export type SwingSide = "all" | "fade" | "have" | "unknown";

export const SWING_SIDES: Record<
  Exclude<SwingSide, "all">,
  { title: string; detail: (name: string) => string }
> = {
  fade: { title: "Fade", detail: (name) => `${name} doesn't have them` },
  have: { title: "Have", detail: (name) => `${name} has them too` },
  unknown: {
    title: "Not known yet",
    detail: () => "could be in a locked slot",
  },
};

export interface SwingGroup<T> {
  side: SwingSide;
  players: T[];
}

export type PooledSwingPlayer = LiveSwingPlayer & {
  player: LivePoolPlayer | null;
  gameStatus: LivePoolPlayer["gameStatus"];
};

/** The feed's swing players with their pool rows, matched by key, else by name. */
export function swingWithPool(
  players: LiveSwingPlayer[],
  pool: LivePoolPlayer[],
): PooledSwingPlayer[] {
  return players.map((swing) => {
    const player =
      pool.find((row) => row.key === swing.playerKey) ??
      pool.find((row) => row.name.trim() === swing.name.trim()) ??
      null;
    return { ...swing, player, gameStatus: player?.gameStatus ?? null };
  });
}

/** A locked slot can only hide a player whose game has not started, or whose status is unknown. */
const couldBeLocked = (status: LiveLineupPlayer["gameStatus"]) =>
  status !== "in-progress" && status !== "final";

/**
 * Swing players by whether the lineup has them: Fade, Have, then those a locked slot might hide.
 * Without a lineup, or with none of it revealed, there is nothing to measure against: one list.
 */
export function groupSwing<
  T extends {
    name: string;
    playerKey: string | null;
    gameStatus: LiveLineupPlayer["gameStatus"];
  },
>(lineup: LiveLineupPlayer[] | null, swing: T[]): SwingGroup<T>[] {
  const revealed = (lineup ?? []).filter((player) => !player.locked);
  if (revealed.length === 0) return [{ side: "all", players: swing }];
  const locked = revealed.length < (lineup ?? []).length;
  const sideOf = (player: T): SwingSide => {
    if (revealed.some((slot) => isSamePlayer(slot, player))) return "have";
    return locked && couldBeLocked(player.gameStatus) ? "unknown" : "fade";
  };
  return (["fade", "have", "unknown"] as const)
    .map((side) => ({
      side,
      players: swing.filter((player) => sideOf(player) === side),
    }))
    .filter((group) => group.players.length > 0);
}

/**
 * Where to centre each pin: at its own figure, moved only as far as needed to keep `gap` between
 * centres and `margin` from both ends. Returned in the order given.
 */
export function spreadPins(
  targets: number[],
  width: number,
  { gap, margin }: { gap: number; margin: number },
): number[] {
  const room = width - 2 * margin;
  const space =
    targets.length > 1 ? Math.min(gap, room / (targets.length - 1)) : gap;
  const clusters: Array<{ indexes: number[]; start: number }> = [];
  const place = (indexes: number[]) => {
    const span = (indexes.length - 1) * space;
    const middle =
      indexes.reduce((sum, index) => sum + targets[index], 0) / indexes.length;
    const start = Math.max(
      margin,
      Math.min(width - margin - span, middle - span / 2),
    );
    return { indexes, start };
  };
  const order = targets
    .map((_, index) => index)
    .sort((a, b) => targets[a] - targets[b] || a - b);
  for (const index of order) {
    let cluster = place([index]);
    let previous = clusters.at(-1);
    while (
      previous &&
      previous.start + previous.indexes.length * space > cluster.start
    ) {
      clusters.pop();
      cluster = place([...previous.indexes, ...cluster.indexes]);
      previous = clusters.at(-1);
    }
    clusters.push(cluster);
  }
  const centres = targets.map(() => margin);
  for (const { indexes, start } of clusters)
    indexes.forEach((index, at) => (centres[index] = start + at * space));
  return centres;
}
