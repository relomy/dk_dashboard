import { describe, expect, it } from "vitest";
import besideFinal from "../../../contract/goldens/upcoming_beside_final.json";
import upcomingOnly from "../../../contract/goldens/upcoming_only.json";
import { liveDay, upcomingOf, upcomingSports } from "../liveDay";
import { snapshotsNewestFirst } from "../manifestWindow";
import { asSupportedSnapshot } from "./supportedSnapshot";

// The producer's goldens: an NBA contest (300700) starting 2026-10-04T23:00Z, alone and beside a final (300500).
const beside = () => asSupportedSnapshot(structuredClone(besideFinal));
const alone = () => asSupportedSnapshot(structuredClone(upcomingOnly));
const at = (time: string) => Date.parse(`2026-10-04T${time}Z`);
const START = at("23:00:00");
const NOON = at("12:00:00");

const day = (
  snapshot = beside(),
  options: Partial<Parameters<typeof liveDay>[2]> = {},
) =>
  liveDay(snapshot, "nba", {
    now: NOON,
    link: null,
    choice: null,
    ...options,
  });

describe("liveDay", () => {
  it("shows the final first, then the upcoming contest from an hour before its start", () => {
    expect(day()).toMatchObject({ tabs: true, shows: "current" });
    expect(day(beside(), { now: START - 3_600_001 }).shows).toBe("current");
    expect(day(beside(), { now: START - 3_600_000 }).shows).toBe("upcoming");
    expect(day(beside(), { now: START + 600_000 }).shows).toBe("upcoming");
  });

  it("opens the contest the link names, and lets the reader's tab win", () => {
    expect(day(beside(), { link: "300700" })).toMatchObject({
      shows: "upcoming",
      linkUnavailable: false,
    });
    expect(
      day(beside(), { link: "300500", now: START - 60_000 }),
    ).toMatchObject({ shows: "current", linkUnavailable: false });
    const choice = { tab: "current", beside: "300700" } as const;
    expect(day(beside(), { link: "300700", choice }).shows).toBe("current");
  });

  it("says a link's contest is unavailable and picks as it would without one", () => {
    expect(day(beside(), { link: "1" })).toMatchObject({
      linkUnavailable: true,
      shows: "current",
    });
    expect(day(alone(), { link: "1" })).toMatchObject({
      linkUnavailable: true,
      shows: "upcoming",
    });
  });

  it("shows an upcoming contest alone without tabs", () => {
    expect(day(alone())).toMatchObject({
      tabs: false,
      shows: "upcoming",
      contest: null,
    });
  });

  it("keeps a running contest's page unless the link names the upcoming one", () => {
    const running = beside();
    running.sports.nba.contests[0].state = "live";

    expect(day(running, { now: START - 60_000 })).toMatchObject({
      tabs: false,
      shows: "current",
    });
    expect(day(running, { link: "300700" })).toMatchObject({
      tabs: true,
      shows: "upcoming",
    });
  });

  it("ignores a tab chosen beside an earlier upcoming contest", () => {
    const choice = { tab: "current", beside: "1" } as const;
    expect(day(beside(), { now: START - 60_000, choice }).shows).toBe(
      "upcoming",
    );
  });

  it("lets a cancelled contest give way to the upcoming one", () => {
    const cancelled = beside();
    cancelled.sports.nba.contests[0].state = "cancelled";

    expect(day(cancelled, { now: START - 60_000 })).toMatchObject({
      tabs: true,
      shows: "upcoming",
    });
  });

  it("drops the upcoming contest once live data carries it", () => {
    const live = beside();
    const contest = live.sports.nba.contests[0];
    contest.contest_id = "300700";
    contest.state = "live";
    live.sports.nba.primary_contest.contest_id = "300700";

    const choice = { tab: "upcoming", beside: "300700" } as const;
    expect(day(live, { link: "300700", choice })).toMatchObject({
      upcoming: null,
      tabs: false,
      shows: "current",
      linkUnavailable: false,
    });
  });

  it("stops waiting for scores after three hours", () => {
    expect(upcomingOf(alone(), "nba", START + 3 * 3_600_000)).not.toBeNull();
    expect(upcomingOf(alone(), "nba", START + 3 * 3_600_000 + 1)).toBeNull();
    expect(upcomingSports(alone(), START + 4 * 3_600_000)).toEqual([]);
  });

  it("reads a snapshot without upcoming contests as before", () => {
    const old = beside();
    delete old.upcoming_contests;
    expect(day(old)).toMatchObject({
      upcoming: null,
      tabs: false,
      shows: "current",
    });
  });
});

it("leaves a snapshot with no sports out of History", () => {
  const item = (snapshot_at: string, sports_present: string[]) => ({
    snapshot_at,
    path: `snapshots/${snapshot_at}.json`,
    sports_present,
    contest_counts_by_sport: {},
    state_counts: {},
    sports_status: {},
  });
  expect(
    snapshotsNewestFirst([
      item("2026-10-04T12:05:00Z", []),
      item("2026-10-04T12:00:00Z", ["nba"]),
    ]).map(({ snapshot_at }) => snapshot_at),
  ).toEqual(["2026-10-04T12:00:00Z"]);
});
