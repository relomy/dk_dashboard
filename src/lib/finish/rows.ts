/** The picture's rows: one per entry, with a large tie folded into one. */
import { isUserEntry, type FinishedContest } from "../recentResults";
import { FOLD_AT } from "../recentStandings";
import { rankedEntries, type RankedEntry } from "./standing";

export interface PictureRow {
  /** Stable while the same row is on screen. */
  key: string;
  /** Entries ranked before this row, and the ones in it. */
  before: number;
  size: number;
  rankLabel: string;
  /** Null for a folded tie. */
  name: string | null;
  /** A fold beside entries pulled out of the same tie: "5 others". */
  others: boolean;
  points: number | null;
  margin: number | null;
  /** The payout every entry in the row has, else null. */
  payoutCents: number | null;
  cashed: boolean;
  mine: boolean;
  /** The user's best-ranked entry. */
  best: boolean;
  /** Positions in `contest.entries`. */
  indexes: number[];
}

/**
 * The picture for a contest with a cash line. A tie of `FOLD_AT` or more folds, except for the
 * user's entries and the `picked` one, which always have rows of their own, the user's first.
 */
export function pictureRows(
  contest: FinishedContest,
  username: string,
  picked: number | null = null,
): PictureRow[] {
  const entries = rankedEntries(contest);
  const best = entries.find(({ entry }) => isUserEntry(entry, username))?.index;
  const rows: PictureRow[] = [];
  let before = 0;

  const add = (tie: RankedEntry[], fold: boolean, others = false) => {
    const first = tie[0];
    if (!first) return;
    const { entry } = first;
    const same = tie.every((t) => t.entry.payoutCents === entry.payoutCents);
    rows.push({
      key: fold ? `tie-${entry.rank}` : `entry-${first.index}`,
      before,
      size: tie.length,
      rankLabel: first.rankLabel,
      name: fold ? null : entry.name,
      others,
      points: entry.points,
      margin: first.margin,
      payoutCents: same ? entry.payoutCents : null,
      cashed: first.cashed === true,
      mine: !fold && isUserEntry(entry, username),
      best: !fold && first.index === best,
      indexes: tie.map((t) => t.index),
    });
    before += tie.length;
  };

  let at = 0;
  while (at < entries.length) {
    let end = at + 1;
    while (entries[end]?.entry.rank === entries[at]?.entry.rank) end += 1;
    const tie = entries.slice(at, end);
    const mine = tie.filter(({ entry }) => isUserEntry(entry, username));
    const chosen = tie.filter((t) => t.index === picked && !mine.includes(t));
    const rest = tie.filter((t) => !mine.includes(t) && !chosen.includes(t));
    for (const one of [...mine, ...chosen]) add([one], false);
    if (tie.length >= FOLD_AT && rest.length > 1) {
      add(rest, true, rest.length < tie.length);
    } else {
      for (const one of rest) add([one], false);
    }
    at = end;
  }
  return rows;
}
