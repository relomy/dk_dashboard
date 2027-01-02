import type { FinishedContest, ResultEntry } from "../recentResults";

/** A contest of `points` in rank order; equal neighbours tie. */
export function finished(
  points: number[],
  paidPlaces: number | null,
  mine: number[] = [],
): FinishedContest {
  let rank = 0;
  const entries = points.map((value, index): ResultEntry => {
    if (value !== points[index - 1]) rank = index + 1;
    return {
      name: mine.includes(index) ? `me (${index + 1}/9)` : `player${index}`,
      rank,
      points: value,
      payoutCents:
        paidPlaces !== null && rank <= paidPlaces ? 1000 - rank : null,
    };
  });
  return {
    contestId: "c",
    sport: "NFL",
    name: "Contest",
    startTime: null,
    paidPlaces,
    entries,
  };
}

/** `count` scores one point apart, from `from` down. */
export function ladder(from: number, count: number): number[] {
  return Array.from({ length: count }, (_, index) => from - index);
}
