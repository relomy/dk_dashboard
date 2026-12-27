import { formatPoints, formatRank } from "../../lib/format";
import { marginWord, type Mood } from "../../lib/panel";
import { reasonText, REASON_LEAD, type SummaryVip } from "../../lib/shifts";

/** A time of day, with its date when it falls on an earlier day than `reference`. */
export function sinceText(at: string, reference: string): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return at;
  const time = date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
  return date.toDateString() === new Date(reference).toDateString()
    ? time
    : `${date.toLocaleDateString([], { month: "short", day: "numeric" })}, ${time}`;
}

export function summaryMood({ margin, cashing }: SummaryVip): Mood {
  if (margin.to === null) return "neutral";
  return cashing ? "cashing" : "not-cashing";
}

/** "#12 → #13", or one rank when it held or had no earlier figure. */
export function rankMoveText({ rank }: SummaryVip): string | null {
  if (rank.to === null) return null;
  return rank.from === null || rank.from === rank.to
    ? formatRank(rank.to)
    : `${formatRank(rank.from)} → ${formatRank(rank.to)}`;
}

const scoreText = (scored: number | null) => {
  if (scored === null) return null;
  return scored < 0
    ? `Lost ${formatPoints(-scored)}`
    : `Scored ${formatPoints(scored)}`;
};

/** A row's second line: why a crossing happened, else what the VIP scored and where they rank. */
export function rowLine(vip: SummaryVip): {
  lead: string | null;
  rest: string;
} {
  if (vip.path) return { lead: REASON_LEAD[vip.path], rest: reasonText(vip) };
  if (!vip.shifted) return { lead: null, rest: "No change" };
  return {
    lead: null,
    rest: [scoreText(vip.scored), rankMoveText(vip)]
      .filter(Boolean)
      .join(" · "),
  };
}

/** A row in words: the facts its figures and track draw. */
export function rowLabel(name: string, vip: SummaryVip): string {
  const { from, to } = vip.margin;
  const where = (margin: number) =>
    margin === 0
      ? "on the cash line"
      : `${formatPoints(Math.abs(margin))} points ${margin < 0 ? "short of cash" : "clear of cash"}`;
  const line = rowLine(vip);
  return [
    name,
    to === null ? null : where(to),
    vip.shifted && from !== null ? `was ${where(from)}` : null,
    line.lead,
    line.rest,
  ]
    .filter(Boolean)
    .join(". ");
}

export const marginText = (margin: number | null) =>
  margin === null ? null : marginWord(margin);

/** A VIP's place on the shared scale, as a percentage from its left end. */
export type Scale = (margin: number) => number;

/** The narrowest share of the scale either side of the cash line, so its three labels never meet. */
const MIN_SIDE = 0.32;
/** Room kept at each end, as a percentage, so a dot at an extreme stays inside its track. */
const END_PAD = 4;
/** The scale's reach when every margin is level. */
const LEVEL_REACH = 10;

/** A points scale holding the cash line and every position given. */
export function scaleOf(vips: SummaryVip[]): Scale {
  const margins = vips.flatMap((vip) =>
    [vip.shifted ? vip.margin.from : null, vip.margin.to].filter(
      (margin) => margin !== null,
    ),
  );
  let below = -Math.min(0, ...margins);
  let above = Math.max(0, ...margins);
  if (below + above === 0) below = above = LEVEL_REACH;
  const ratio = MIN_SIDE / (1 - MIN_SIDE);
  below = Math.max(below, above * ratio);
  above = Math.max(above, below * ratio);
  return (margin) =>
    END_PAD + ((margin + below) / (below + above)) * (100 - 2 * END_PAD);
}
