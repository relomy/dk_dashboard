import { describe, expect, it } from "vitest";
import {
  finishedDays,
  mergeContests,
  vipSummary,
  type ContestItem,
  type Sources,
} from "../contestList";
import type { ListedReplay } from "../replayList";
import { parseRecentResults } from "../recentResults";

const NOW = new Date(2026, 11, 27, 18).getTime();
const at = (daysBack: number) =>
  new Date(2026, 11, 27 - daysBack, 13).toISOString();

const replay = (over: Partial<ListedReplay> = {}): ListedReplay => ({
  contestId: "1",
  sport: "nfl",
  name: "NFL Double Up",
  startTime: at(1),
  endsFinal: true,
  expiresAt: null,
  margins: [2, -1],
  ...over,
});

const running = (over: Partial<ContestItem> = {}): ContestItem => ({
  contestId: "1",
  sport: "nfl",
  name: "NFL Double Up",
  startTime: at(0),
  kind: "running",
  margins: [1],
  stopsEarly: false,
  target: "live",
  inResults: false,
  progress: { line: "1 game live", stale: false },
  mine: null,
  ...over,
});

const results = parseRecentResults({
  schema_version: 1,
  contests: [
    {
      contest_id: "1",
      sport: "NFLShowdown",
      name: "Showdown",
      start_time: at(1),
      paid_places: 1,
      entries: [{ name: "Friend", rank: 1, points: 10, payout_cents: 500 }],
    },
  ],
});

const merge = (over: Partial<Sources>) =>
  mergeContests({
    snapshot: [],
    replays: [],
    results: null,
    username: "friend",
    now: NOW,
    ...over,
  });

describe("mergeContests", () => {
  it("lists a contest once, a replay with the user's own result", () => {
    const [item, ...rest] = merge({
      snapshot: [running()],
      replays: [replay()],
      results,
    });

    expect(rest).toEqual([]);
    expect(item).toMatchObject({
      kind: "finished",
      target: "replay",
      inResults: true,
      margins: [2, -1],
      mine: { rankLabel: "1", payoutCents: 500 },
    });
  });

  it("opens the standings of a result with no replay and claims nothing about its VIPs", () => {
    const [item] = merge({ results });

    expect(item).toMatchObject({
      sport: "nflshowdown",
      target: "standings",
      margins: null,
    });
    expect(vipSummary(item)).toBeNull();
  });

  it("keeps a contest running while its only replay stopped early", () => {
    expect(
      merge({
        snapshot: [running()],
        replays: [replay({ endsFinal: false })],
      }).map((item) => item.kind),
    ).toEqual(["running"]);
  });

  it("lists a replay that stopped early once the snapshot has moved on", () => {
    const [item] = merge({ replays: [replay({ endsFinal: false })] });

    expect(vipSummary(item)).toBe("1 of 2 cashing when the replay stops");
  });

  it("gives a replay without VIPs nothing to play", () => {
    expect(merge({ replays: [replay({ margins: [] })] })[0]).toMatchObject({
      target: null,
    });
    expect(
      merge({ replays: [replay({ margins: [] })], results })[0],
    ).toMatchObject({ target: "standings" });
  });

  const own = {
    rankLabel: "3",
    fieldSize: null,
    distance: null,
    position: null,
  };
  const done = running({ kind: "finished", progress: null, mine: own });

  it("keeps the snapshot's own result when the results do not have the contest", () => {
    expect(merge({ snapshot: [done], replays: [replay()] })[0]).toMatchObject({
      target: "replay",
      mine: own,
    });
  });

  it("opens a finished snapshot contest's early replay, keeping the final margins", () => {
    expect(
      merge({ snapshot: [done], replays: [replay({ endsFinal: false })] }),
    ).toMatchObject([
      { target: "replay", margins: [1], stopsEarly: false, mine: own },
    ]);
  });

  it("still opens a contest whose replay has no VIPs", () => {
    expect(
      merge({ snapshot: [done], replays: [replay({ margins: [] })] })[0],
    ).toMatchObject({ target: "live" });
  });

  it("puts upcoming contests soonest first", () => {
    const soon = running({ kind: "upcoming", startTime: at(-1) });
    const later = running({
      contestId: "2",
      kind: "upcoming",
      startTime: at(-2),
    });

    expect(
      merge({ snapshot: [later, soon] }).map((item) => item.contestId),
    ).toEqual(["1", "2"]);
  });

  it("says how many VIP margins it does not know", () => {
    expect(vipSummary(running({ kind: "finished", margins: [2, null] }))).toBe(
      "1 of 2 cashed, 1 unknown",
    );
  });

  it("leaves out a replay past its expiry", () => {
    expect(merge({ replays: [replay({ expiresAt: at(1) })] })).toEqual([]);
  });
});

describe("finishedDays", () => {
  const items = merge({
    replays: [0, 1, 6, 20, 300].map((ago) =>
      replay({ contestId: String(ago), startTime: at(ago) }),
    ),
  });
  const headings = (weeks: number) =>
    finishedDays(items, NOW, weeks).days.map((day) => day.heading);

  it("shows the last week by day, newest first", () => {
    expect(headings(1)).toEqual(["Today", "Yesterday", "Monday, Dec 21"]);
  });

  it("asks for as many weeks as reach the next older contest", () => {
    expect(finishedDays(items, NOW, 1).olderWeeks).toBe(3);
    expect(finishedDays(items, NOW, 3).olderWeeks).toBe(43);
    expect(finishedDays(items, NOW, 43).olderWeeks).toBeNull();
    expect(headings(43).at(-1)).toBe("Monday, Mar 2");
  });
});
