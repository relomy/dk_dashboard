/**
 * The one list the Contests page shows: the latest snapshot's contests, the published replays
 * (`replayList.ts`) and the finished results (`recentResults.ts`), each contest once, and the order,
 * filters and day groups over them. The page only renders these values.
 */
import type { ListedReplay } from "./replayList";
import {
  findUserEntries,
  positionOf,
  type Distance,
  type PositionView,
  type RecentResults,
} from "./recentResults";

/** What the row of a contest with no live data shows in place of VIP results. */
export interface UpcomingRow {
  /** "2 VIPs", "2+ VIPs" or "No VIPs yet"; null when nothing says who is in. */
  vips: string | null;
  /** The start time; null when the feed gives none. */
  time: string | null;
  /** Under the time: "in 5h 16m", "Sunday" or "started". */
  note: string | null;
}

/** The user's own result in a contest. */
export interface OwnResult {
  rankLabel: string | null;
  fieldSize: number | null;
  distance: Distance | null;
  /** Absent while the contest runs; null when a finished one cannot settle it. */
  payoutCents?: number | null;
  /** Where the rank sits in the field; null without a finished contest's standings. */
  position: PositionView | null;
}

export interface ContestItem {
  contestId: string;
  /** The snapshot's sport key, lowercase, whatever the source calls the sport. */
  sport: string;
  name: string;
  startTime: string | null;
  kind: "running" | "upcoming" | "finished";
  /** Each VIP's points from the cash line, null when unknown. The list is null when nothing says who the VIPs were. */
  margins: (number | null)[] | null;
  /** The replay stops before the contest ended, so the margins are not final. */
  stopsEarly: boolean;
  /** Where the row leads; null when there is nothing to open. */
  target: "replay" | "standings" | "live" | null;
  /** The final standings are published, so they can be opened. */
  inResults: boolean;
  /** Set on an upcoming contest from the snapshot only. */
  upcoming?: UpcomingRow;
  /** The game line of a running contest, or what an upcoming one waits for; null otherwise. */
  progress: { line: string; stale: boolean } | null;
  /** Null when the user did not enter, or nothing says so. */
  mine: OwnResult | null;
}

export interface Sources {
  snapshot: ContestItem[];
  replays: ListedReplay[];
  results: RecentResults | null;
  username: string | null;
  now: number;
}

function resultItems(
  results: RecentResults,
  username: string | null,
): ContestItem[] {
  const mine = new Map(
    (username === null ? [] : findUserEntries(results, username)).map(
      (found) => [found.contest.contestId, found],
    ),
  );
  return results.contests.map((contest) => {
    const found = mine.get(contest.contestId);
    const position = found ? positionOf(contest, found.best) : null;
    return {
      contestId: contest.contestId,
      sport: contest.sport.toLowerCase(),
      name: contest.name,
      startTime: contest.startTime,
      kind: "finished",
      margins: null,
      stopsEarly: false,
      target: "standings",
      inResults: true,
      progress: null,
      mine:
        found && position
          ? {
              rankLabel: position.rankLabel,
              fieldSize: position.fieldSize,
              distance: position.distance,
              payoutCents: found.best.payoutCents,
              position,
            }
          : null,
    };
  });
}

/** A replay over what the results and the snapshot already say about the same contest. */
function withReplay(
  replay: ListedReplay,
  result: ContestItem | undefined,
  current: ContestItem | undefined,
): ContestItem {
  const hasVips = replay.margins.length > 0;
  // A replay without VIPs has nothing to play, so the row opens whatever else there is.
  const other = result ? "standings" : current ? "live" : null;
  return {
    contestId: replay.contestId,
    sport: replay.sport,
    name: replay.name,
    startTime:
      replay.startTime ?? result?.startTime ?? current?.startTime ?? null,
    kind: "finished",
    margins: replay.margins,
    stopsEarly: !replay.endsFinal,
    target: hasVips ? "replay" : other,
    inResults: result !== undefined,
    progress: null,
    mine: result?.mine ?? current?.mine ?? null,
  };
}

/**
 * Each contest once. A published result or a replay that saw the end beats a snapshot that still calls
 * the contest running. A replay that stopped early only adds something to play to a snapshot's finished
 * contest, and nothing to one that is running.
 */
export function mergeContests({
  snapshot,
  replays,
  results,
  username,
  now,
}: Sources): ContestItem[] {
  const merged = new Map<string, ContestItem>(
    (results ? resultItems(results, username) : []).map((item) => [
      item.contestId,
      item,
    ]),
  );
  const inSnapshot = new Map(snapshot.map((item) => [item.contestId, item]));
  for (const replay of replays) {
    if (replay.expiresAt !== null && Date.parse(replay.expiresAt) <= now)
      continue;
    const result = merged.get(replay.contestId);
    const current = inSnapshot.get(replay.contestId);
    if (replay.endsFinal || result || !current) {
      merged.set(replay.contestId, withReplay(replay, result, current));
    } else if (current.kind === "finished" && replay.margins.length > 0) {
      merged.set(replay.contestId, { ...current, target: "replay" });
    }
  }
  for (const item of snapshot) {
    if (!merged.has(item.contestId)) merged.set(item.contestId, item);
  }
  // Newest first, but the next to start leads the upcoming contests.
  const order = (item: ContestItem) =>
    item.kind === "upcoming" ? -startMs(item) : startMs(item);
  return [...merged.values()].sort(
    (a, b) =>
      Number(a.kind === "upcoming") - Number(b.kind === "upcoming") ||
      order(b) - order(a) ||
      a.contestId.localeCompare(b.contestId),
  );
}

/** Sort key for newest first; a contest with no start time goes last. */
function startMs(item: ContestItem): number {
  return item.startTime === null ? 0 : Date.parse(item.startTime) || 0;
}

/** "3 of 5 cashed", or how many VIPs when no margin is known. Null when nothing says who they were. */
export function vipSummary(item: ContestItem): string | null {
  const { margins } = item;
  if (margins === null) return null;
  const count = margins.length;
  if (count === 0) return "No VIPs";
  if (margins.every((margin) => margin === null))
    return `${count} ${count === 1 ? "VIP" : "VIPs"}`;
  const over = margins.filter(
    (margin) => margin !== null && margin >= 0,
  ).length;
  const unknown = margins.filter((margin) => margin === null).length;
  let did = "cashed";
  if (item.kind === "running") did = "cashing";
  else if (item.stopsEarly) did = "cashing when the replay stops";
  return `${over} of ${count} ${did}${unknown ? `, ${unknown} unknown` : ""}`;
}

export function bestMargin(margins: (number | null)[]): number | null {
  const known = margins.filter((margin) => margin !== null);
  return known.length === 0 ? null : Math.max(...known);
}

/** Whole local days from a contest's start to now; 0 is today. */
function daysAgo(startTime: string, now: number): number {
  const day = (date: Date) =>
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round(
    (day(new Date(now)) - day(new Date(startTime))) / 86_400_000,
  );
}

function dayHeading(startTime: string, now: number): string {
  const ago = daysAgo(startTime, now);
  if (ago === 0) return "Today";
  if (ago === 1) return "Yesterday";
  const date = new Date(startTime);
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year:
      date.getFullYear() === new Date(now).getFullYear()
        ? undefined
        : "numeric",
  });
}

export interface ContestDay {
  heading: string;
  items: ContestItem[];
}

export interface FinishedDays {
  days: ContestDay[];
  /** The number of weeks that shows the next older contest; null when every contest is shown. */
  olderWeeks: number | null;
}

/**
 * The finished contests of the last `weeks` weeks by day, newest first; contests with no start time
 * show once nothing older is left out. Takes items in `mergeContests` order.
 */
export function finishedDays(
  items: ContestItem[],
  now: number,
  weeks: number,
): FinishedDays {
  const days: ContestDay[] = [];
  const undated: ContestItem[] = [];
  let olderWeeks: number | null = null;
  for (const item of items) {
    if (item.kind !== "finished") continue;
    if (item.startTime === null) {
      undated.push(item);
      continue;
    }
    const ago = daysAgo(item.startTime, now);
    if (ago >= weeks * 7) {
      olderWeeks ??= Math.floor(ago / 7) + 1;
      continue;
    }
    const heading = dayHeading(item.startTime, now);
    const last = days.at(-1);
    if (last?.heading === heading) last.items.push(item);
    else days.push({ heading, items: [item] });
  }
  if (olderWeeks === null && undated.length > 0)
    days.push({ heading: "Date unknown", items: undated });
  return { days, olderWeeks };
}
