import { formatPoints, DASH } from "./format";
import { marginWord, signedMargin, type PanelView } from "./panel";
import type { Fact } from "./panelFacts";
import {
  isOpen,
  type Replay,
  type ReplayVip,
  type TurningPoint,
} from "./replay";

// What the replay page says about one VIP at one step. Every time, tint and word comes from the
// same margin, so the panel, the chart, the tabs and the rail can't disagree.

const cents = (value: number) => Math.round(value * 100) / 100;

/** Points over the cash line at a step; null when either is unknown. */
export function marginAt(
  replay: Replay,
  vip: ReplayVip,
  step: number,
): number | null {
  const points = vip.points[step] ?? null;
  const line = replay.steps[step]?.cashPoints ?? null;
  // `+ 0` turns a rounded −0 into 0.
  return points === null || line === null ? null : cents(points - line) + 0;
}

const DAY_MS = 20 * 3_600_000;

/** A local time in two parts; `day` is null unless the replay runs over several days. */
export function timeParts(replay: Replay, iso: string, timeZone?: string) {
  const first = replay.steps[0]?.at ?? iso;
  const last = replay.steps.at(-1)?.at ?? iso;
  const days = Date.parse(last) - Date.parse(first) > DAY_MS;
  const date = new Date(iso);
  return {
    day: days
      ? date.toLocaleDateString("en-US", { weekday: "short", timeZone })
      : null,
    clock: date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone,
    }),
  };
}

/** "7:15 PM", local unless a zone is named, with the weekday when the replay runs over several days. */
export function timeLabel(
  replay: Replay,
  iso: string,
  timeZone?: string,
): string {
  const { day, clock } = timeParts(replay, iso, timeZone);
  return day === null ? clock : `${day} ${clock}`;
}

/** A first step later than this after the start means the feed picked the contest up late. */
const LATE_MS = 12 * 60_000;

export const startsLate = (replay: Replay) =>
  replay.startTime !== null &&
  Date.parse(replay.steps[0]?.at ?? "") - Date.parse(replay.startTime) >
    LATE_MS;

export const stepTime = (replay: Replay, step: number, timeZone?: string) =>
  timeLabel(replay, replay.steps[step]?.at ?? "", timeZone);

/** The last step of a file that saw the contest end: the only place "Final" is said. */
const isFinalStep = (replay: Replay, step: number) =>
  replay.endsFinal && step === replay.steps.length - 1;

const rankText = (rank: number | null) =>
  rank === null ? DASH : `#${rank.toLocaleString("en-US")}`;

const ofEntries = (replay: Replay) =>
  replay.entryCount === null
    ? ""
    : `of ${replay.entryCount.toLocaleString("en-US")}`;

export function replayPanel(
  replay: Replay,
  vip: ReplayVip,
  step: number,
): PanelView {
  const margin = marginAt(replay, vip, step);
  const points = vip.points[step] ?? null;
  const rank = vip.rank[step] ?? null;
  const final = isFinalStep(replay, step);
  const aside = { strong: rankText(rank), rest: ofEntries(replay) };
  if (points === null) {
    return {
      mood: "neutral",
      status: "Not in the standings",
      headline: "No score",
      rollingMargin: null,
      points,
      sub: "the replay has no score at this time",
      aside: null,
    };
  }
  if (margin === null) {
    return {
      mood: "neutral",
      status: final
        ? "Final, no cash line in the feed"
        : "No cash line in the feed",
      headline: rankText(rank),
      rollingMargin: null,
      points,
      sub: ofEntries(replay) ? `${ofEntries(replay)} entries` : null,
      aside: { strong: null, rest: "points" },
    };
  }
  const short = margin < 0;
  const now = short ? "Not cashing" : "Cashing";
  return {
    mood: short ? "not-cashing" : "cashing",
    status: final ? `Final, ${short ? "missed the cash" : "cashed"}` : now,
    headline: marginWord(margin),
    rollingMargin: null,
    points,
    sub:
      margin === 0
        ? "level with the cash line"
        : `points ${short ? "short" : "clear"} of cash`,
    aside,
  };
}

/** The steps the facts are taken over: those where the margin is known and scoring has begun. */
function scoredSteps(replay: Replay, vip: ReplayVip) {
  return replay.steps.flatMap(({ cashPoints }, step) => {
    const margin = marginAt(replay, vip, step);
    return margin === null || !cashPoints ? [] : [{ step, margin }];
  });
}

export function replayFacts(replay: Replay, vip: ReplayVip): Fact[] {
  const scored = scoredSteps(replay, vip);
  const first = scored[0];
  const best =
    first && scored.reduce((a, b) => (b.margin > a.margin ? b : a), first);
  const worst =
    first && scored.reduce((a, b) => (b.margin < a.margin ? b : a), first);
  const cashing = scored.filter(({ margin }) => margin >= 0).length;
  const extreme = (label: string, found: typeof best): Fact => ({
    label,
    // "On the line" doesn't fit a third of a phone.
    value: found
      ? found.margin === 0
        ? "Level"
        : marginWord(found.margin)
      : null,
    sub: found ? stepTime(replay, found.step) : null,
  });
  return [
    {
      label: "Cashing for",
      value: first ? `${Math.round((cashing / scored.length) * 100)}%` : null,
      sub: isOpen(replay)
        ? "so far"
        : startsLate(replay)
          ? "of the replay"
          : replay.endsFinal
            ? "of the slate"
            : "of the slate so far",
    },
    extreme("Best", best),
    extreme("Worst", worst),
  ];
}

export interface TurningText {
  step: number;
  time: string;
  title: string;
  detail: string | null;
  margin: number;
}

function cashLineMove(replay: Replay, step: number): string | null {
  const now = replay.steps[step]?.cashPoints ?? null;
  const before = replay.steps[step - 1]?.cashPoints ?? null;
  if (now === null || before === null) return null;
  if (now === before) return "The cash line held";
  return `The cash line ${now > before ? "rose" : "fell"}`;
}

export const crossesCash = (kind: TurningPoint["kind"]) =>
  kind === "into_cash" || kind === "out_of_cash";

const TITLES: Record<TurningPoint["kind"], string> = {
  into_cash: "Into the cash",
  out_of_cash: "Out of the cash",
  gain: "Moved up",
  loss: "Dropped back",
};

type Gainer = NonNullable<TurningPoint["player"]>;

const gainWords = ({ name, gained }: Gainer) =>
  `${name} ${signedMargin(gained)}`;

/** Who was behind a move, saying so where the VIP didn't have them. */
export const playWords = (player: Gainer) =>
  player.rostered ? gainWords(player) : `Missed ${gainWords(player)}`;

/** What a turning point says. It names who gained, never a play: snapshots only show points changing. */
export function turningText(replay: Replay, point: TurningPoint): TurningText {
  const { step, kind, margin, player } = point;
  const base = { step, margin, time: stepTime(replay, step) };
  if (!player) {
    return {
      ...base,
      title: TITLES[kind],
      detail: cashLineMove(replay, step),
    };
  }
  const gain = gainWords(player);
  const share =
    player.rostered || player.ownershipPct === null
      ? null
      : `on ${Math.round(player.ownershipPct)}% of entries`;
  if (crossesCash(kind)) {
    return {
      ...base,
      title: TITLES[kind],
      detail: share ? `${gain}, ${share}` : gain,
    };
  }
  if (!player.rostered) {
    return { ...base, title: playWords(player), detail: share };
  }
  const soFar =
    player.playerKey === null
      ? null
      : (replay.players[player.playerKey]?.points[step] ?? null);
  return {
    ...base,
    title: gain,
    detail: soFar === null ? null : `${formatPoints(soFar)} so far`,
  };
}

/** The line beside the play button: the span at rest, else the latest turning point by then. */
export function replayCaption(
  replay: Replay,
  vip: ReplayVip,
  step: number | null,
  running = false,
): { title: string; detail: string | null } {
  if (step === null) {
    const end = stepTime(replay, replay.steps.length - 1);
    return {
      title: replay.endsFinal ? "Replay the slate" : "Replay so far",
      detail: running ? `Updated ${end}` : `${stepTime(replay, 0)} to ${end}`,
    };
  }
  const latest = vip.turningPoints.filter((point) => point.step <= step).at(-1);
  if (!latest) {
    return { title: "No turning points yet", detail: null };
  }
  const { title, detail, time } = turningText(replay, latest);
  return { title, detail: detail ? `${time}, ${detail}` : time };
}

/** The stretches with missing snapshots, as the steps either side of each. */
export function replayGaps(replay: Replay) {
  return replay.steps.flatMap(({ gapBefore }, step) =>
    gapBefore && step > 0 ? [{ before: step - 1, after: step }] : [],
  );
}
