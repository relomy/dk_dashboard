import { afterEach, expect, it } from "vitest";
import {
  findUserEntries,
  formatContestDate,
  parseRecentResults,
} from "../recentResults";

const originalTz = process.env.TZ;

afterEach(() => {
  if (originalTz === undefined) {
    delete process.env.TZ;
  } else {
    process.env.TZ = originalTz;
  }
});

function contest(id: string, startTime: string) {
  return {
    contest_id: id,
    sport: "NFL",
    name: `Contest ${id}`,
    start_time: startTime,
    entries: [{ name: "me", rank: 1, points: 1, payout: null }],
  };
}

it("drops a contest whose start_time is not a date, so the others stay newest first", () => {
  const results = parseRecentResults({
    contests: [
      contest("a", "2026-10-01T00:00:00Z"),
      contest("bad", "garbage"),
      contest("c", "2026-10-03T00:00:00Z"),
      contest("d", "2026-10-02T00:00:00Z"),
      contest("e", "2026-10-05T00:00:00Z"),
    ],
  });

  expect(
    findUserEntries(results, "me").map((found) => found.contest.contestId),
  ).toEqual(["e", "c", "d", "a"]);
});

it("shows the contest date in the viewer's local time, not UTC", () => {
  process.env.TZ = "America/New_York";

  // 9pm on Oct 4 in New York is already Oct 5 in UTC.
  expect(formatContestDate("2026-10-05T01:00:00Z")).toBe("Oct 4, 2026");
});
