/**
 * Which contest a sport's live page is about: the upcoming one (`upcoming_contests`), the one in
 * `sports`, or both behind two tabs. The page, the sport menus and Home all ask here, so they agree on
 * whether a sport has an upcoming contest.
 */
import type { UpcomingContest } from "./generated/snapshot";
import type { LiveSnapshot } from "./interpretedSnapshot";
import { resolvePrimaryContest } from "./liveModel";
import { normalizeContestState } from "./contestDisplay";
import type { ContestState } from "./types";

export type { UpcomingContest };

/** A started contest waits this long for its first scores; the producer drops it after the same time. */
const WAIT_FOR_SCORES_MS = 3 * 60 * 60 * 1000;
/** Without a link that says otherwise, the page turns to the upcoming contest this long before it starts. */
const TURN_TO_TODAY_MS = 60 * 60 * 1000;

/** The page's two tabs: the upcoming contest, and the one `sports` holds. */
export type DayTab = "upcoming" | "current";

/** The tab the reader chose, and which upcoming contest it was chosen beside. */
export interface TabChoice {
  tab: DayTab;
  beside: string;
}

/** The URL names the choice; without one, or one made beside an earlier contest, `liveDay` picks. */
export function chosenTab(params: URLSearchParams): TabChoice | null {
  const tab = params.get("tab");
  const beside = params.get("next");
  return (tab === "upcoming" || tab === "current") && beside
    ? { tab, beside }
    : null;
}

export function tabSearch(
  params: URLSearchParams,
  { tab, beside }: TabChoice,
): string {
  const next = new URLSearchParams(params);
  next.set("tab", tab);
  next.set("next", beside);
  return next.toString();
}

export interface LiveDay {
  upcoming: UpcomingContest | null;
  /** The sport's primary contest in `sports`; null without one. */
  contest: {
    id: string;
    state: ContestState;
    startTime: string | null;
    completedAt: string | null;
  } | null;
  tabs: boolean;
  shows: DayTab;
  /** The link named a contest this page has nothing for. */
  linkUnavailable: boolean;
}

const startedAt = (entry: UpcomingContest) => Date.parse(entry.start_time);

function primaryOf(snapshot: LiveSnapshot, sport: string): LiveDay["contest"] {
  const payload = snapshot.sports[sport];
  const contest = payload?.primary_contest
    ? resolvePrimaryContest(payload.contests, payload.primary_contest)
    : null;
  return contest
    ? {
        id: String(contest.contest_id),
        state: normalizeContestState(contest.state),
        startTime: contest.start_time || null,
        completedAt: contest.completed_at || null,
      }
    : null;
}

/**
 * The sport's upcoming contest, or null. One already in `sports` as the primary contest has its live
 * data, and one that has waited past the producer's limit is left over from a feed that stopped.
 */
export function upcomingOf(
  snapshot: LiveSnapshot,
  sport: string,
  now: number,
): UpcomingContest | null {
  const entry = snapshot.upcoming_contests?.[sport];
  if (!entry || now - startedAt(entry) > WAIT_FOR_SCORES_MS) return null;
  return primaryOf(snapshot, sport)?.id === entry.contest_id ? null : entry;
}

/** The sports with an upcoming contest, soonest first. */
export function upcomingSports(snapshot: LiveSnapshot, now: number): string[] {
  return Object.keys(snapshot.upcoming_contests ?? {})
    .flatMap((sport) => {
      const entry = upcomingOf(snapshot, sport, now);
      return entry ? [{ sport, start: startedAt(entry) }] : [];
    })
    .sort((a, b) => a.start - b.start)
    .map(({ sport }) => sport);
}

/**
 * The tabs show beside a contest that is not live, or when a link names the upcoming contest while
 * another is. `choice` is the reader's. Otherwise a link decides, and without one the upcoming
 * contest takes over an hour before its start.
 */
export function liveDay(
  snapshot: LiveSnapshot,
  sport: string,
  {
    now,
    link,
    choice,
  }: { now: number; link: string | null; choice: TabChoice | null },
): LiveDay {
  const upcoming = upcomingOf(snapshot, sport, now);
  const contest = primaryOf(snapshot, sport);
  const linked = upcoming !== null && link === upcoming.contest_id;
  const linkUnavailable = link !== null && !linked && link !== contest?.id;
  const day = { upcoming, contest, linkUnavailable };
  if (!upcoming) return { ...day, tabs: false, shows: "current" };
  if (!contest) return { ...day, tabs: false, shows: "upcoming" };
  if (contest.state === "live" && !linked) {
    return { ...day, tabs: false, shows: "current" };
  }
  let shows: DayTab;
  if (choice?.beside === upcoming.contest_id) shows = choice.tab;
  else if (linked) shows = "upcoming";
  else if (link === contest.id) shows = "current";
  else {
    const soon = startedAt(upcoming) - now <= TURN_TO_TODAY_MS;
    shows = soon ? "upcoming" : "current";
  }
  return { ...day, tabs: true, shows };
}
