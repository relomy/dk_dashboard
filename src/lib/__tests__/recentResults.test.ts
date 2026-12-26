import { expect, it } from "vitest";
import { findUserEntries, parseRecentResults } from "../recentResults";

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
