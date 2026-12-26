/**
 * What the My contests list and the final standings show about finished contests: cashed, cash line,
 * distance to it, tie sizes, day groups and the folded rows. The pages only render these values.
 */
import { formatPoints } from "./format";
import type {
  FinishedContest,
  ResultEntry,
  UserContest,
} from "./recentResults";

/** A tie of this many entries or more is folded into one row. */
export const FOLD_AT = 5;

/** "NFLSHOWDOWN" and "NFLShowdown" both read "NFL Showdown". */
export function sportLabel(sport: string): string {
  const spaced = sport
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2");
  const showdown = /^(.*\S)\s*SHOWDOWN$/.exec(spaced);
  return showdown?.[1] ? `${showdown[1]} Showdown` : spaced;
}

/** Whether the entry's rank is at or above the last paid place; null when `paid_places` is unknown. */
export function isCashed(
  contest: FinishedContest,
  entry: ResultEntry,
): boolean | null {
  return contest.paidPlaces === null ? null : entry.rank <= contest.paidPlaces;
}

/** The lowest points among the cashed entries; null when unknown or nobody cashed with points. */
export function cashLine(contest: FinishedContest): number | null {
  const paid = contest.paidPlaces;
  if (paid === null) {
    return null;
  }
  let line: number | null = null;
  for (const entry of contest.entries) {
    if (entry.rank <= paid && entry.points !== null) {
      line = line === null ? entry.points : Math.min(line, entry.points);
    }
  }
  return line;
}

/** "T213" for a rank held by several entries, "213" for one held by a single entry. */
function rankLabelOf(rank: number, entriesAtRank: number): string {
  return `${entriesAtRank > 1 ? "T" : ""}${rank}`;
}

/** How many entries hold each rank. */
function tieSizes(contest: FinishedContest): Map<number, number> {
  const sizes = new Map<number, number>();
  for (const entry of contest.entries) {
    sizes.set(entry.rank, (sizes.get(entry.rank) ?? 0) + 1);
  }
  return sizes;
}

export interface Distance {
  kind: "above" | "on" | "below";
  label: string;
}

/** Points from the cash line; null when either the line or the entry's points are unknown. */
export function distanceToCashLine(
  contest: FinishedContest,
  entry: ResultEntry,
): Distance | null {
  const line = cashLine(contest);
  if (line === null || entry.points === null) {
    return null;
  }
  const diff = Math.round((entry.points - line) * 100) / 100;
  if (diff === 0 && isCashed(contest, entry) !== false) {
    return { kind: "on", label: "On the cash line" };
  }
  return diff > 0
    ? { kind: "above", label: `${formatPoints(diff)} above cash line` }
    : { kind: "below", label: `Missed by ${formatPoints(-diff)}` };
}

export interface PositionView {
  rankLabel: string;
  /** Others holding the same rank. */
  tiedWith: number;
  fieldSize: number;
  /** Marker position along the bar, 0 to 100. */
  markerPct: number;
  /** Share of the field that is paid, 0 to 100; null when `paid_places` is unknown. */
  paidPct: number | null;
  distance: Distance | null;
  /** The bar's text label. */
  label: string;
}

/**
 * Where an entry stands in its contest. `isMine` leaves the user's own entries out of `tiedWith`, which counts
 * other people; the rank label still counts every entry at the rank.
 */
export function positionOf(
  contest: FinishedContest,
  entry: ResultEntry,
  isMine?: (entry: ResultEntry) => boolean,
): PositionView {
  const fieldSize = contest.entries.length;
  const atRank = contest.entries.filter((other) => other.rank === entry.rank);
  const tiedWith = isMine
    ? atRank.filter((other) => !isMine(other)).length
    : atRank.length - 1;
  const rankLabel = rankLabelOf(entry.rank, atRank.length);
  const paidPct =
    contest.paidPlaces === null || fieldSize === 0
      ? null
      : Math.min(100, (contest.paidPlaces / fieldSize) * 100);
  const markerPct =
    fieldSize === 0 ? 0 : Math.min(100, (entry.rank / fieldSize) * 100);
  const distance = distanceToCashLine(contest, entry);
  const paid =
    contest.paidPlaces === null
      ? "paid places unknown"
      : `${contest.paidPlaces} paid places`;
  return {
    rankLabel,
    tiedWith,
    fieldSize,
    markerPct,
    paidPct,
    distance,
    label: `Rank ${rankLabel} of ${fieldSize}, ${paid}${distance ? `, ${distance.label}` : ""}`,
  };
}

export interface ContestRow {
  contest: FinishedContest;
  entry: ResultEntry;
  position: PositionView;
}

export interface DayGroup {
  heading: string;
  rows: ContestRow[];
}

function dayKey(startTime: string): string {
  const date = new Date(startTime);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/** One row per contest led by the best entry, grouped by the local day the contest started. Input is newest first. */
export function groupContestsByDay(contests: UserContest[]): DayGroup[] {
  const groups: DayGroup[] = [];
  let lastKey: string | null = null;
  for (const { contest, best } of contests) {
    const key =
      contest.startTime === null ? "unknown" : dayKey(contest.startTime);
    if (key !== lastKey) {
      groups.push({
        heading:
          contest.startTime === null
            ? "Date unknown"
            : new Date(contest.startTime).toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
              }),
        rows: [],
      });
      lastKey = key;
    }
    groups[groups.length - 1]?.rows.push({
      contest,
      entry: best,
      position: positionOf(contest, best),
    });
  }
  return groups;
}

/** "cashed 20 of 34", counting only contests whose paid places are known; null when none are. */
export function cashedSummary(contests: UserContest[]): string | null {
  let known = 0;
  let cashed = 0;
  for (const { contest, best } of contests) {
    const result = isCashed(contest, best);
    if (result !== null) {
      known += 1;
      cashed += result ? 1 : 0;
    }
  }
  return known === 0 ? null : `cashed ${cashed} of ${known}`;
}

export type StandingsItem =
  | { kind: "entry"; entry: ResultEntry; rankLabel: string; mine: boolean }
  | {
      kind: "tie";
      key: string;
      rankLabel: string;
      /** User's entries first, then the rest in rank order. */
      entries: ResultEntry[];
      mineCount: number;
      /** Entries in the tie that are not the user's. */
      others: number;
      /** Points and payout when every entry in the tie has the same ones, else null. */
      shared: { points: number | null; payoutCents: number | null } | null;
    }
  | { kind: "divider"; label: string };

/** The table body: ties of 5 or more folded, the user's entries marked, a divider after the last cashed rank. */
export function buildStandings(
  contest: FinishedContest,
  isMine: (entry: ResultEntry) => boolean,
): StandingsItem[] {
  const items: StandingsItem[] = [];
  const line = cashLine(contest);
  const paid = contest.paidPlaces;
  const entries = contest.entries;
  let index = 0;
  while (index < entries.length) {
    const rank = entries[index]?.rank ?? 0;
    let end = index;
    while (entries[end + 1]?.rank === rank) {
      end += 1;
    }
    const tie = entries.slice(index, end + 1);
    const rankLabel = rankLabelOf(rank, tie.length);
    if (tie.length >= FOLD_AT) {
      const mine = tie.filter(isMine);
      const first = tie[0];
      const same = tie.every(
        (entry) =>
          entry.points === first?.points &&
          entry.payoutCents === first?.payoutCents,
      );
      items.push({
        kind: "tie",
        key: `tie-${rank}`,
        rankLabel,
        entries: [...mine, ...tie.filter((entry) => !isMine(entry))],
        mineCount: mine.length,
        others: tie.length - mine.length,
        shared:
          same && first
            ? { points: first.points, payoutCents: first.payoutCents }
            : null,
      });
    } else {
      for (const entry of tie) {
        items.push({ kind: "entry", entry, rankLabel, mine: isMine(entry) });
      }
    }
    const next = entries[end + 1];
    if (
      paid !== null &&
      line !== null &&
      rank <= paid &&
      (next === undefined || next.rank > paid)
    ) {
      items.push({ kind: "divider", label: `Cash line ${formatPoints(line)}` });
    }
    index = end + 1;
  }
  return items;
}

/** Entries whose name contains the query, ignoring capitals; each is one result with its own rank label. */
export function searchEntries(
  contest: FinishedContest,
  query: string,
): { entry: ResultEntry; rankLabel: string }[] {
  const needle = query.trim().toLowerCase();
  if (needle === "") {
    return [];
  }
  const sizes = tieSizes(contest);
  return contest.entries
    .filter((entry) => entry.name.toLowerCase().includes(needle))
    .map((entry) => ({
      entry,
      rankLabel: rankLabelOf(entry.rank, sizes.get(entry.rank) ?? 1),
    }));
}
