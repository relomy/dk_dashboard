import { DASH } from "./format";
import type { LiveModel, LiveTrain, LiveVip } from "./liveModelTypes";
import { baseSport } from "./playerCard";

// What the tinted panel and its tabs say about one VIP or Train. Everything that states a position
// (tint, headline sign, tab colour, rail colour) comes from the one `Standing`, so they can't disagree.

export type Standing =
  | { kind: "not-started" }
  | { kind: "no-score" }
  | { kind: "no-cash-line" }
  /** Points above the cash line, to 2 decimals; 0 is level, which cashes. */
  | { kind: "margin"; margin: number };

export type Mood = "cashing" | "not-cashing" | "neutral";

/** The colour of a margin word: level is the cash line's amber. */
export type Tone = Mood | "level";

const cents = (value: number) => Math.round(value * 100) / 100;

function standing(
  model: LiveModel,
  points: number | null,
  distance: number | null,
): Standing {
  if (model.contest.state === "upcoming") return { kind: "not-started" };
  if (points === null && distance === null) return { kind: "no-score" };
  const line = model.cashLine.points;
  const margin =
    distance ?? (points === null || line === null ? null : points - line);
  return margin === null
    ? { kind: "no-cash-line" }
    : // `+ 0` turns a rounded −0 into 0.
      { kind: "margin", margin: cents(margin) + 0 };
}

export const vipStanding = (model: LiveModel, vip: LiveVip): Standing =>
  standing(model, vip.points, vip.distanceToCash.points);

export const trainStanding = (model: LiveModel, train: LiveTrain): Standing =>
  standing(model, train.points, null);

export function moodOf(position: Standing): Mood {
  if (position.kind !== "margin") return "neutral";
  return position.margin < 0 ? "not-cashing" : "cashing";
}

export function toneOf(position: Standing): Tone {
  return position.kind === "margin" && position.margin === 0
    ? "level"
    : moodOf(position);
}

/** "+2.52" or "−3.66", with a true minus sign. */
export function signedMargin(margin: number): string {
  return `${margin < 0 ? "−" : "+"}${Math.abs(margin).toFixed(2)}`;
}

/** A margin as words: "On the line" at level. */
export const marginWord = (margin: number) =>
  margin === 0 ? "On the line" : signedMargin(margin);

const rankText = (rank: number | null) =>
  rank === null ? DASH : `#${rank.toLocaleString("en-US")}`;

/** The second line of a tab, where "On the line" does not fit. */
export function tabWord(position: Standing, rank: number | null): string {
  switch (position.kind) {
    case "not-started":
      return "Entered";
    case "no-score":
      return "No score";
    case "no-cash-line":
      return rankText(rank);
    case "margin":
      return position.margin === 0 ? "Level" : signedMargin(position.margin);
  }
}

export interface PanelView {
  mood: Mood;
  /** Null when there is nothing to add to the headline. */
  status: string | null;
  headline: string;
  /** Set when the headline is this signed margin, so it can roll from the last one. */
  rollingMargin: number | null;
  points: number | null;
  sub: string | null;
  /** The line's right end: a rank in ink, then its field. */
  aside: { strong: string | null; rest: string } | null;
}

export const FIRST_START: Record<string, string> = {
  nfl: "first kickoff",
  cfb: "first kickoff",
  soc: "first kickoff",
  nba: "first tip-off",
  mlb: "first pitch",
  golf: "first tee time",
  pga: "first tee time",
};

const unit = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/** "in 42 minutes", "in 1 hour", "in 3 days"; null once the start has passed. */
export function countdown(startMs: number, now: number): string | null {
  const left = startMs - now;
  if (!(left > 0)) return null;
  const minutes = Math.ceil(left / 60_000);
  if (minutes < 60) return `in ${unit(minutes, "minute")}`;
  if (minutes < 1_440) return `in ${unit(Math.floor(minutes / 60), "hour")}`;
  return `in ${unit(Math.floor(minutes / 1_440), "day")}`;
}

export function notStarted(model: LiveModel, now: number) {
  const { startTime } = model.contest;
  const start = startTime === null ? Number.NaN : Date.parse(startTime);
  if (Number.isNaN(start))
    return { status: null, headline: "Not started", sub: null };
  const name = FIRST_START[baseSport(model.sport)] ?? "first game";
  return {
    status: "Not started",
    headline: new Date(start).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }),
    sub: [name, countdown(start, now)].filter(Boolean).join(", "),
  };
}

const rankAside = (model: LiveModel, rank: number | null) => ({
  strong: rankText(rank),
  rest:
    model.fieldSize === null
      ? ""
      : `of ${model.fieldSize.toLocaleString("en-US")}`,
});

/**
 * "Level with N others": the standings rows on the cash line, the VIP's own aside. The count is exact
 * only when the standings reach below the line or hold the whole field.
 */
function levelText(model: LiveModel, vip: LiveVip): string {
  const line = model.cashLine.points;
  const unknown = "level with the cash line";
  if (model.standings.availability !== "available" || line === null)
    return unknown;
  const rows = model.standings.data;
  const others = rows.filter(
    (row) =>
      row.points !== null &&
      cents(row.points) === cents(line) &&
      row.key !== vip.key &&
      row.name !== vip.name,
  ).length;
  const complete =
    rows.some((row) => row.points !== null && row.points < line) ||
    (model.fieldSize !== null && rows.length >= model.fieldSize);
  if (others === 0) return complete ? "No one else level" : unknown;
  const count = others.toLocaleString("en-US");
  if (!complete) return `Level with at least ${unit(others, "other")}`;
  return `Level with ${count} other${others === 1 ? "" : "s"}`;
}

const finalStatus = (margin: number) =>
  margin < 0 ? "Final, missed the cash" : "Final, cashed";

export function vipPanel(
  model: LiveModel,
  vip: LiveVip,
  { now }: { now: number },
): PanelView {
  const position = vipStanding(model, vip);
  const final = model.contest.state === "completed";
  const base = {
    mood: moodOf(position),
    rollingMargin: null,
    points: vip.points,
  };
  switch (position.kind) {
    case "not-started":
      return { ...base, ...notStarted(model, now), points: null, aside: null };
    case "no-score":
      return {
        ...base,
        status: "Not in the standings",
        headline: "No score",
        sub: "the feed has no score for this entry",
        aside: null,
      };
    case "no-cash-line":
      return {
        ...base,
        status: final
          ? "Final, no cash line in the feed"
          : "No cash line in the feed",
        headline: rankText(vip.rank),
        sub:
          model.fieldSize === null
            ? null
            : `of ${model.fieldSize.toLocaleString("en-US")} entries`,
        aside: { strong: null, rest: "points" },
      };
    case "margin": {
      const { margin } = position;
      const live = margin < 0 ? "Not cashing" : "Cashing";
      return {
        ...base,
        status: final ? finalStatus(margin) : live,
        headline: marginWord(margin),
        rollingMargin: margin === 0 ? null : margin,
        sub:
          margin === 0
            ? levelText(model, vip)
            : `points ${margin < 0 ? "short" : "clear"} of cash`,
        aside: rankAside(model, vip.rank),
      };
    }
  }
}

function trainStatus(position: Standing, final: boolean): string {
  if (position.kind === "not-started") return "Not started";
  if (position.kind === "no-score") return "No score in the feed";
  if (position.kind === "no-cash-line")
    return final
      ? "Final, no cash line in the feed"
      : "No cash line in the feed";
  const { margin } = position;
  const words = final
    ? finalStatus(margin)
    : margin < 0
      ? "Not cashing"
      : "Cashing";
  if (margin === 0) return `${words}, on the line`;
  const distance = Math.abs(margin).toFixed(2);
  return `${words}, ${distance} ${margin < 0 ? "short" : "clear"}`;
}

/** A train's lineups are only "the same" when the feed does not say they share fewer slots. */
function trainSub({ closeness }: LiveTrain): string {
  return !closeness || closeness.identical
    ? "entries on the same lineup"
    : `entries sharing at least ${closeness.minShared} of ${closeness.slotCount}`;
}

export function trainPanel(model: LiveModel, train: LiveTrain): PanelView {
  const position = trainStanding(model, train);
  return {
    mood: moodOf(position),
    status: trainStatus(position, model.contest.state === "completed"),
    headline: `×${train.entries.toLocaleString("en-US")}`,
    rollingMargin: null,
    points: train.points,
    sub: trainSub(train),
    aside: train.rank === null ? null : rankAside(model, train.rank),
  };
}

/**
 * Which top corners of the panel are square: the selected tab's, when it touches that edge. Up to three
 * tabs sit in thirds, so only a third tab reaches the right one.
 */
export function squareCorners(active: number, tabs: number) {
  return { left: active === 0, right: active === tabs - 1 && tabs >= 3 };
}
