import { formatPoints } from "./format";
import { gameOf, KICKOFF_SPORTS } from "./lineupRows";
import { isGolfSport } from "./liveGolf";
import type { LiveModel, LivePoolPlayer } from "./liveModelTypes";
import { cardClockText, clockOf } from "./livePlayers";
import { FIRST_START } from "./panel";
import { baseSport } from "./playerCard";

// What the ownership panel leading Players says: a headline, one bar per player and the figures under
// the bars. A player's ownership that the feed does not send has no bar, which is not a bar of zero.

export type BarTone = "final" | "in-play" | "not-started" | "unknown";

export interface OwnershipBar {
  key: string;
  name: string;
  /** Ownership in percent, above zero. */
  pct: number;
  /** Null when the player has none to show: not sent, or not started. */
  points: number | null;
  tone: BarTone;
}

export interface AxisShare {
  figure: number;
  label: string;
}

export interface OwnershipChart {
  /** Left to right: grouped by tone, most owned first within a group. */
  bars: OwnershipBar[];
  /** Ownership DraftKings has not revealed, drawn after the bars; 0 when there is none to claim. */
  hidden: number;
  /** The whole width: the bars' ownership plus `hidden`. */
  total: number;
  /** The most-owned player's ownership, the full height. */
  most: number;
  /** The groups' whole-number shares, or a sentence when the feed cannot group. */
  axis: AxisShare[] | string;
  description: string;
}

export interface OwnershipView {
  status: string | null;
  /** Null when the feed sends no figure for it. */
  headline: string | null;
  /** Small words after the headline. */
  suffix: string | null;
  /** The player named at the headline's right. */
  name: string | null;
  sub: string | null;
  /** The sub line's right end, its middle in ink. */
  aside: { before: string; strong: string; after: string } | null;
  chart: OwnershipChart | null;
  /** What the hidden block says when it is read. */
  reveal: string;
}

const GROUPS: Array<[BarTone, string]> = [
  ["final", "final"],
  ["in-play", "in play"],
  ["not-started", "not started"],
  ["unknown", "status unknown"],
];

/** Whole numbers adding to 100: the parts left over go to the largest remainders, the first on a tie. */
export function wholeShares(parts: number[]): number[] {
  const total = parts.reduce((sum, part) => sum + part, 0);
  if (total <= 0) return parts.map(() => 0);
  const exact = parts.map((part) => (part * 100) / total);
  const whole = exact.map(Math.floor);
  const left = 100 - whole.reduce((sum, part) => sum + part, 0);
  const largest = exact
    .map((part, index) => ({ index, rest: part - Math.floor(part) }))
    // Rounded, so that float noise does not decide a tie.
    .sort((a, b) => Math.round((b.rest - a.rest) * 1e9) || a.index - b.index);
  for (const { index } of largest.slice(0, left)) {
    whole[index] = (whole[index] ?? 0) + 1;
  }
  return whole;
}

/**
 * The ownership of players DraftKings has not revealed: slots × 100 less what the pool holds. Only a
 * locked slot in a tracked lineup shows that anything is hidden, and golf hides nothing.
 */
export function notRevealed(model: LiveModel, owned: number): number {
  if (isGolfSport(model.sport) || model.contest.state === "completed") return 0;
  if (!model.vips.some((vip) => vip.players.some((player) => player.locked)))
    return 0;
  const slots = Math.max(0, ...model.vips.map((vip) => vip.players.length));
  const hidden = slots * 100 - owned;
  // A sum of hundredths can leave a hair of a remainder.
  return hidden < 0.005 ? 0 : hidden;
}

/** The bar under a share of the whole width; "hidden" past the bars, null off either end. */
export function barAt(
  chart: OwnershipChart,
  share: number,
): OwnershipBar | "hidden" | null {
  const at = share * chart.total;
  if (at < 0) return null;
  let end = 0;
  for (const bar of chart.bars) {
    end += bar.pct;
    if (at < end) return bar;
  }
  return chart.hidden > 0 ? "hidden" : (chart.bars.at(-1) ?? null);
}

/** "72.0%, 4.30 pts". */
export function barReading(bar: OwnershipBar): string {
  const own = `${bar.pct.toFixed(1)}%`;
  return bar.points === null ? own : `${own}, ${formatPoints(bar.points)} pts`;
}

// Soccer is worded as football is, though its lineup rows are not grouped by kickoff.
const kickoff = (sport: string) =>
  baseSport(sport) === "soc" || KICKOFF_SPORTS.has(baseSport(sport));

/** Football and soccer start at kickoff; other sports are worded as their VIPs panel words the start. */
function opensText(sport: string): string {
  if (kickoff(sport)) return "Ownership opens at kickoff";
  const first = FIRST_START[baseSport(sport)];
  return first === undefined
    ? "Ownership opens when games start"
    : `Ownership opens at ${first.replace("first", "the first")}`;
}

/** A clock at 0 says nothing: the period may be over, or overtime about to start. */
const minutesAbove0 = ({ minutesLeft }: LivePoolPlayer) =>
  minutesLeft === 0 ? null : minutesLeft;

/** A Showdown's one game and its clock, "ATL at NO, 21m left"; null unless it is being played. */
function showdownGame({ pool, games, stale }: LiveModel): string | null {
  // One game: its clock is decided with the games list, and only without one by a player's.
  const [listed] = games.length === 1 ? games : [];
  for (const player of pool) {
    if (player.gameStatus !== "in-progress") continue;
    const game = gameOf({
      matchup: player.matchup,
      team: player.team,
      gameInfo: player.status,
    });
    if (!game) continue;
    const minutes = listed ? listed.minutesLeft : minutesAbove0(player);
    const clock = stale
      ? null
      : cardClockText(
          clockOf({
            game_status: player.status,
            time_remaining_minutes: minutes ?? undefined,
          }),
        );
    const title = game.replace("@", " at ");
    if (!clock) return title;
    return `${title}, ${clock}${/\dm$/.test(clock) ? " left" : ""}`;
  }
  return null;
}

const count = (value: number, word: string) =>
  `${value.toLocaleString("en-US")} ${word}${value === 1 ? "" : "s"}`;

const view = (
  parts: Partial<OwnershipView> & Pick<OwnershipView, "headline">,
): OwnershipView => ({
  reveal: "",
  status: null,
  suffix: null,
  name: null,
  sub: null,
  aside: null,
  chart: null,
  ...parts,
});

function beforeStart(model: LiveModel): OwnershipView {
  const { startTime } = model.contest;
  const start = startTime === null ? Number.NaN : Date.parse(startTime);
  const time = Number.isNaN(start)
    ? null
    : new Date(start).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      });
  const players = model.pool.length;
  return view({
    status: time === null ? null : "Not started",
    headline: time ?? "Not started",
    sub: opensText(model.sport),
    aside:
      players === 0
        ? null
        : {
            before: "",
            strong: players.toLocaleString("en-US"),
            after: players === 1 ? " player" : " players",
          },
  });
}

const toneOf = (player: LivePoolPlayer): BarTone => {
  if (player.gameStatus === "final") return "final";
  if (player.gameStatus === "in-progress") return "in-play";
  return player.gameStatus === "pre-game" ? "not-started" : "unknown";
};

/** The players with ownership above zero as bars in the given tone, or each in their game's. */
function barsOf(pool: LivePoolPlayer[], tone: BarTone | null): OwnershipBar[] {
  const order = (bar: OwnershipBar) =>
    GROUPS.findIndex(([group]) => group === bar.tone);
  return pool
    .flatMap((player) => {
      const pct = player.ownershipPct;
      if (pct === null || pct <= 0) return [];
      return [
        {
          key: player.key,
          name: player.name,
          pct,
          points: player.gameStatus === "pre-game" ? null : player.points,
          tone: tone ?? toneOf(player),
        },
      ];
    })
    .sort((a, b) => order(a) - order(b) || b.pct - a.pct);
}

const sum = (bars: OwnershipBar[]) =>
  bars.reduce((total, bar) => total + bar.pct, 0);

function chartOf(
  bars: OwnershipBar[],
  hidden: number,
  axis: OwnershipChart["axis"],
  noun: string,
): OwnershipChart | null {
  if (bars.length === 0) return null;
  const top = bars.reduce((best, bar) => (bar.pct > best.pct ? bar : best));
  const shares =
    typeof axis === "string"
      ? `. ${axis === "Bar height is ownership" ? "" : `${axis}. `}`
      : `: ${axis.map(({ figure, label }) => `${figure}% ${label}`).join(", ")}. `;
  return {
    bars,
    hidden,
    total: sum(bars) + hidden,
    most: top.pct,
    axis,
    description: `Ownership of ${count(bars.length, noun)}, one bar each${shares}Most owned: ${top.name}, ${top.pct.toFixed(1)}%.`,
  };
}

/** The layout naming the most-owned player, for when there is nothing left to count down. */
function mostOwned(model: LiveModel, final: boolean): OwnershipView {
  const golf = isGolfSport(model.sport);
  const noun = golf ? "golfer" : "player";
  const status = final ? "Most owned, all final" : "Most owned";
  const known = model.pool.filter((player) => player.ownershipPct !== null);
  if (known.length === 0)
    return view({ status, headline: null, sub: "Ownership isn't in the feed" });
  const top = known.reduce((best, player) =>
    (player.ownershipPct ?? 0) > (best.ownershipPct ?? 0) ? player : best,
  );
  const bars = barsOf(known, final ? "final" : "in-play");
  const vips = top.vipIndexes.length;
  const axis = final
    ? [{ figure: 100, label: "final" }]
    : golf
      ? "Bar height is ownership"
      : "Game status isn't in the feed";
  return view({
    status,
    headline: `${(top.ownershipPct ?? 0).toFixed(1)}%`,
    name: top.name,
    sub: `${count(bars.length, noun)} owned`,
    aside:
      model.vips.length === 0
        ? null
        : vips === 0
          ? { before: "on no VIP", strong: "", after: "" }
          : {
              before: "on ",
              strong: `${vips} of ${model.vips.length}`,
              after: model.vips.length === 1 ? " VIP" : " VIPs",
            },
    chart: chartOf(bars, 0, axis, noun),
  });
}

/** `gameLine` is off where the top bar already names a Showdown's game and clock, as on phones. */
export function ownershipPanel(
  model: LiveModel,
  { gameLine = true }: { gameLine?: boolean } = {},
): OwnershipView {
  const { pool, contest, sport } = model;
  if (contest.state === "upcoming") return beforeStart(model);
  if (contest.state === "completed") return mostOwned(model, true);
  if (isGolfSport(sport) || pool.every((player) => player.gameStatus === null))
    return mostOwned(model, false);

  const bars = barsOf(pool, null);
  const hidden = notRevealed(model, sum(bars));
  if (bars.length === 0) return mostOwned(model, false);
  if (hidden === 0 && pool.every((player) => player.gameStatus === "final"))
    return mostOwned(model, true);

  const figures = wholeShares([
    ...GROUPS.map(([tone]) => sum(bars.filter((bar) => bar.tone === tone))),
    hidden,
  ]);
  const labels = [...GROUPS.map(([, label]) => label), "not revealed"];
  const axis = figures.flatMap((figure, index) =>
    figure === 0 ? [] : [{ figure, label: labels[index] ?? "" }],
  );
  const showdown = gameLine && /showdown$/i.test(sport);
  return view({
    status: (showdown ? showdownGame(model) : null) ?? "Games under way",
    // In play, not started and not revealed: what "Still to play" counts, not the unknown.
    headline: `${(figures[1] ?? 0) + (figures[2] ?? 0) + (figures[4] ?? 0)}%`,
    suffix: "to come",
    sub: "of ownership hasn't finished playing",
    aside: {
      before: "",
      strong: bars.length.toLocaleString("en-US"),
      after: bars.length === 1 ? " player" : " players",
    },
    chart: chartOf(bars, hidden, axis, "player"),
    reveal: kickoff(sport)
      ? "Revealed at kickoff"
      : "Revealed as each game starts",
  });
}
