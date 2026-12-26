/**
 * Finished contests from `results/recent.json` (served by `/api/results`) and the one place that
 * finds a user's entries in them. The list page, the final-standings page and Settings all use
 * `findUserEntries`, so they agree on who "my" entries are.
 */

export interface ResultEntry {
  name: string;
  rank: number;
  points: number;
  /** Null when the entry won nothing the producer recorded; show a dash, never $0. */
  payout: number | null;
}

export interface FinishedContest {
  contestId: string;
  sport: string;
  name: string;
  /** ISO timestamp the contest started. */
  startTime: string;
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
  const points = num(value.points);
  if (name === null || rank === null || points === null) {
    return null;
  }
  return { name, rank, points, payout: num(value.payout) };
}

function parseContest(value: unknown): FinishedContest | null {
  if (!isObject(value) || !Array.isArray(value.entries)) {
    return null;
  }
  const rawId = value.contest_id;
  const contestId = typeof rawId === "number" ? String(rawId) : str(rawId);
  const sport = str(value.sport);
  const name = str(value.name);
  const startTime = str(value.start_time);
  if (!contestId || !sport || !name || !startTime) {
    return null;
  }
  if (Number.isNaN(Date.parse(startTime))) {
    return null;
  }
  const entries = value.entries
    .map(parseEntry)
    .filter((entry): entry is ResultEntry => entry !== null)
    .sort((a, b) => a.rank - b.rank);
  return { contestId, sport, name, startTime, entries };
}

/** Reads the `/api/results` payload; contests or entries that lack required fields are dropped. */
export function parseRecentResults(payload: unknown): RecentResults {
  if (!isObject(payload) || !Array.isArray(payload.contests)) {
    throw new Error("Invalid results response.");
  }
  return {
    contests: payload.contests
      .map(parseContest)
      .filter((contest): contest is FinishedContest => contest !== null),
  };
}

/** Whether an entry name is the DraftKings username, ignoring capitals and surrounding spaces. */
export function isUserEntry(entry: ResultEntry, username: string): boolean {
  return entry.name.trim().toLowerCase() === username.trim().toLowerCase();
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
      Date.parse(b.contest.startTime) - Date.parse(a.contest.startTime) ||
      a.contest.contestId.localeCompare(b.contest.contestId),
  );
}

/** Shown where a user's entries should be but none matched, by the list page and by Settings. */
export function noEntriesMessage(username: string): string {
  return `No entries found for DraftKings username "${username}" in the last 30 days.`;
}

/** A payout in whole dollars, or a dash when the entry has none. A null payout is never $0. */
export function formatPayout(payout: number | null): string {
  if (payout === null) {
    return "—";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: payout % 1 === 0 ? 0 : 2,
  }).format(payout);
}

/** The contest's start date in UTC, such as "Oct 4, 2026". */
export function formatContestDate(startTime: string): string {
  return new Date(startTime).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
