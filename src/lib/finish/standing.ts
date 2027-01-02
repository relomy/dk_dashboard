/** Where the user finished: their entries, each one's margin and how many others are around them. */
import {
  isUserEntry,
  type FinishedContest,
  type ResultEntry,
} from "../recentResults";
import { cashLine, isCashed, rankLabelOf, tieSizes } from "../recentStandings";

export interface RankedEntry {
  /** Position in `contest.entries`, which identifies the entry. */
  index: number;
  entry: ResultEntry;
  rankLabel: string;
  /** Null when `paid_places` is unknown. */
  cashed: boolean | null;
  /** Points from the cash line; null when the line or the points are unknown. */
  margin: number | null;
}

export interface Standing {
  /** The user's entries, best rank first. */
  mine: RankedEntry[];
  /** Other people's entries ranked above, level with and below the user's best. */
  beat: number;
  tied: number;
  behind: number;
  /** Null when any of the user's payouts is unknown. */
  payoutCents: number | null;
}

export function marginFrom(
  line: number | null,
  points: number | null,
): number | null {
  return line === null || points === null
    ? null
    : Math.round((points - line) * 100) / 100;
}

/** Every entry of the contest, in rank order. */
export function rankedEntries(contest: FinishedContest): RankedEntry[] {
  const line = cashLine(contest);
  const sizes = tieSizes(contest);
  return contest.entries.map((entry, index) => ({
    index,
    entry,
    rankLabel: rankLabelOf(entry.rank, sizes.get(entry.rank) ?? 1),
    cashed: isCashed(contest, entry),
    margin: marginFrom(line, entry.points),
  }));
}

/** Null when no entry is the user's. */
export function standingOf(
  contest: FinishedContest,
  username: string,
): Standing | null {
  const entries = rankedEntries(contest);
  const mine = entries.filter(({ entry }) => isUserEntry(entry, username));
  const best = mine[0];
  if (!best) {
    return null;
  }
  let beat = 0;
  let tied = 0;
  let behind = 0;
  for (const { entry } of entries) {
    if (isUserEntry(entry, username)) continue;
    if (entry.rank < best.entry.rank) beat += 1;
    else if (entry.rank === best.entry.rank) tied += 1;
    else behind += 1;
  }
  const payoutCents = mine.reduce<number | null>(
    (total, { entry }) =>
      total === null || entry.payoutCents === null
        ? null
        : total + entry.payoutCents,
    0,
  );
  return { mine, beat, tied, behind, payoutCents };
}

/**
 * Whether paid entries win different amounts, so each row has to show its own.
 * A tie splits its payouts, so tied entries count only when fewer than two paid
 * entries stand alone: one tie on the cash line of a double up leaves it flat.
 */
export function payoutsVary(contest: FinishedContest): boolean {
  const sizes = tieSizes(contest);
  const paid = contest.entries.filter((entry) => entry.payoutCents);
  const alone = paid.filter((entry) => sizes.get(entry.rank) === 1);
  const compared = alone.length > 1 ? alone : paid;
  return new Set(compared.map((entry) => entry.payoutCents)).size > 1;
}
