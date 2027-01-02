/**
 * Finished contests from `results/recent.json` (served by `/api/results`) and the one place that
 * finds a user's entries in them. The list page, the final-standings page and Settings all use
 * `findUserEntries`, so they agree on who "my" entries are. dk_results owns the file's format:
 * `docs/snapshot-schema/recent-results.md` in that repo.
 */

/** The only `schema_version` this module reads. */
const SCHEMA_VERSION = 1;

export interface ResultEntry {
  name: string;
  rank: number;
  /** Null when the standings show none. */
  points: number | null;
  /** Zero when the entry won nothing; null when the producer could not settle it, so never show that as $0. */
  payoutCents: number | null;
}

export interface FinishedContest {
  contestId: string;
  sport: string;
  name: string;
  /** ISO timestamp the contest started; null when unknown. */
  startTime: string | null;
  /** The last paid rank; null when the producer does not say, so nothing may be derived from payouts. */
  paidPlaces: number | null;
  /** Entries in rank order. */
  entries: ResultEntry[];
}

export interface RecentResults {
  contests: FinishedContest[];
}

/** One contest the user entered, with their best-ranked entry and every row that matched. */
export interface UserContest {
  contest: FinishedContest;
  best: ResultEntry;
  matches: ResultEntry[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

function str(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

function num(value: unknown): number | null {
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseEntry(value: unknown): ResultEntry | null {
  if (!isObject(value)) {
    return null;
  }
  const name = str(value.name);
  const rank = num(value.rank);
  if (name === null || rank === null) {
    return null;
  }
  return {
    name,
    rank,
    points: num(value.points),
    payoutCents: num(value.payout_cents),
  };
}

function parseContest(value: unknown): FinishedContest | null {
  if (!isObject(value) || !Array.isArray(value.entries)) {
    return null;
  }
  const rawId = value.contest_id;
  const contestId = typeof rawId === "number" ? String(rawId) : str(rawId);
  const sport = str(value.sport);
  const name = str(value.name);
  if (!contestId || !sport || !name) {
    return null;
  }
  const rawStart = str(value.start_time);
  const startTime =
    rawStart !== null && Number.isNaN(Date.parse(rawStart)) ? null : rawStart;
  const rawPaid = num(value.paid_places);
  const paidPlaces =
    rawPaid !== null && Number.isInteger(rawPaid) && rawPaid >= 0
      ? rawPaid
      : null;
  const entries = value.entries
    .map(parseEntry)
    .filter((entry): entry is ResultEntry => entry !== null)
    .sort((a, b) => a.rank - b.rank);
  return { contestId, sport, name, startTime, paidPlaces, entries };
}

/**
 * Reads the `/api/results` payload. Contests or entries that cannot be identified are dropped; an unknown
 * `schema_version` throws, so a format change reads as a load error and not as "no entries".
 */
export function parseRecentResults(payload: unknown): RecentResults {
  if (
    !isObject(payload) ||
    payload.schema_version !== SCHEMA_VERSION ||
    !Array.isArray(payload.contests)
  ) {
    throw new Error("Invalid results response.");
  }
  return {
    contests: payload.contests
      .map(parseContest)
      .filter((contest): contest is FinishedContest => contest !== null),
  };
}

/** DraftKings adds this to the username when a user has several entries in a contest: "name (2/150)". */
const MULTI_ENTRY_SUFFIX = /\s*\(\d+\/\d+\)$/;

/** DraftKings' "(1/2)" on an entry name, or null when it has none. */
export function multiEntrySuffix(name: string): string | null {
  return MULTI_ENTRY_SUFFIX.exec(name.trim())?.[0].trim() ?? null;
}

/** Whether an entry name belongs to the DraftKings username, ignoring capitals, outer spaces and a multi-entry suffix. */
export function isUserName(name: string, username: string): boolean {
  const owner = name.trim().replace(MULTI_ENTRY_SUFFIX, "");
  return owner.toLowerCase() === username.trim().toLowerCase();
}

export function isUserEntry(entry: ResultEntry, username: string): boolean {
  return isUserName(entry.name, username);
}

/** Sort key for newest first; a contest with no start time goes last. */
function startMs(contest: FinishedContest): number {
  return contest.startTime === null ? 0 : Date.parse(contest.startTime);
}

/** The user's contests, newest first. Several entries in one contest make one line, led by the best rank. */
export function findUserEntries(
  results: RecentResults,
  username: string,
): UserContest[] {
  const found: UserContest[] = [];
  for (const contest of results.contests) {
    const matches = contest.entries.filter((entry) =>
      isUserEntry(entry, username),
    );
    const best = matches[0];
    if (best) {
      found.push({ contest, best, matches });
    }
  }
  return found.sort(
    (a, b) =>
      startMs(b.contest) - startMs(a.contest) ||
      a.contest.contestId.localeCompare(b.contest.contestId),
  );
}

/** Shown on the list page where a user's entries should be but none matched. */
export function noEntriesMessage(username: string): string {
  return `No entries found for DraftKings username "${username}" in the last 30 days.`;
}

/** A payout in dollars, with cents only when there are some, or a dash when it is unknown. */
export function formatPayout(payoutCents: number | null): string {
  if (payoutCents === null) {
    return "—";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: payoutCents % 100 === 0 ? 0 : 2,
  }).format(payoutCents / 100);
}

/** The contest's start date in the viewer's local time, such as "Oct 4", or a dash when unknown. */
export function formatContestDate(startTime: string | null): string {
  if (startTime === null) {
    return "—";
  }
  return new Date(startTime).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export * from "./recentStandings";
