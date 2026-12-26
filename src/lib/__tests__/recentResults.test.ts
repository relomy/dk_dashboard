import { afterEach, expect, it } from "vitest";
import mockResults from "../../../public/mock/results/recent.json";
import {
  buildStandings,
  positionOf,
  distanceToCashLine,
  findUserEntries,
  formatContestDate,
  sportLabel,
  formatPayout,
  isUserEntry,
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

function contest(id: string, startTime: string | null) {
  return {
    contest_id: id,
    sport: "NFL",
    name: `Contest ${id}`,
    start_time: startTime,
    entries: [{ name: "me", rank: 1, points: 1, payout_cents: null }],
  };
}

it("keeps contests with no usable start_time, after the others, which stay newest first", () => {
  const results = parseRecentResults({
    schema_version: 1,
    contests: [
      contest("a", "2026-10-01T00:00:00Z"),
      contest("x-bad", "garbage"),
      contest("y-null", null),
      contest("c", "2026-10-03T00:00:00Z"),
      contest("d", "2026-10-02T00:00:00Z"),
      contest("e", "2026-10-05T00:00:00Z"),
    ],
  });

  expect(
    findUserEntries(results, "me").map((found) => found.contest.contestId),
  ).toEqual(["e", "c", "d", "a", "x-bad", "y-null"]);
});

it("shows the contest date in the viewer's local time, not UTC", () => {
  process.env.TZ = "America/New_York";

  // 9pm on Oct 4 in New York is already Oct 5 in UTC.
  expect(formatContestDate("2026-10-05T01:00:00Z")).toBe("Oct 4");
});

it("reads a contest in the format dk_results publishes", () => {
  // Every field of dk_results docs/snapshot-schema/recent-results.md, schema_version 1.
  const results = parseRecentResults({
    schema_version: 1,
    contests: [
      {
        contest_id: "190000001",
        sport: "NFLShowdown",
        name: "NFL Showdown $25 Double Up",
        start_time: "2026-12-20T01:15:00Z",
        completed_at: "2026-12-20T05:02:11Z",
        entry_fee_cents: 2500,
        entry_count: 3,
        paid_places: 2,
        is_primary: true,
        entries: [
          { name: "a", rank: 1, points: 101.5, payout_cents: 4500 },
          { name: "b", rank: 2, points: null, payout_cents: null },
          { name: "c", rank: 3, points: 0, payout_cents: 0 },
        ],
      },
    ],
  });

  expect(results.contests).toEqual([
    {
      contestId: "190000001",
      sport: "NFLShowdown",
      name: "NFL Showdown $25 Double Up",
      startTime: "2026-12-20T01:15:00Z",
      paidPlaces: 2,
      entries: [
        { name: "a", rank: 1, points: 101.5, payoutCents: 4500 },
        { name: "b", rank: 2, points: null, payoutCents: null },
        { name: "c", rank: 3, points: 0, payoutCents: 0 },
      ],
    },
  ]);
});

it("refuses a schema_version it does not know", () => {
  expect(() => parseRecentResults({ schema_version: 2, contests: [] })).toThrow(
    "Invalid results response.",
  );
});

it.each([
  ["Me", true],
  [" ME ", true],
  ["Me (2/150)", true],
  ["Me (2)", false],
  ["Mel", false],
])("matches entry name %j to the username me: %s", (name, expected) => {
  const entry = { name, rank: 1, points: 1, payoutCents: null };
  expect(isUserEntry(entry, "me")).toBe(expected);
});

it.each([
  [null, "—"],
  [0, "$0"],
  [4500, "$45"],
  [150_050, "$1,500.50"],
])("shows a payout of %s cents as %s", (cents, expected) => {
  expect(formatPayout(cents)).toBe(expected);
});

it("shows a dash for an unknown contest date", () => {
  expect(formatContestDate(null)).toBe("—");
});

it("reads a null or invalid paid_places as unknown", () => {
  const read = (paid: unknown) =>
    parseRecentResults({
      schema_version: 1,
      contests: [
        {
          contest_id: "1",
          sport: "NFL",
          name: "n",
          start_time: null,
          paid_places: paid,
          entries: [],
        },
      ],
    }).contests[0]?.paidPlaces;

  expect(read(null)).toBeNull();
  expect(read(2.5)).toBeNull();
  expect(read(0)).toBe(0);
});

it.each([
  ["NFLSHOWDOWN", "NFL Showdown"],
  ["NFLShowdown", "NFL Showdown"],
  ["NFL", "NFL"],
  ["GOLF", "GOLF"],
])("reads sport %s as %s", (sport, expected) => {
  expect(sportLabel(sport)).toBe(expected);
});

it("keeps a folded tie, an unknown date and unknown paid places in the mock results file", () => {
  const { contests } = parseRecentResults(mockResults);
  const ranks = new Map<number, number>();
  for (const entry of contests.find((c) => c.contestId === "mock-nfl-1")
    ?.entries ?? []) {
    ranks.set(entry.rank, (ranks.get(entry.rank) ?? 0) + 1);
  }

  expect(Math.max(...ranks.values())).toBeGreaterThanOrEqual(5);
  expect(contests.some((c) => c.startTime === null)).toBe(true);
  expect(contests.some((c) => c.paidPlaces === null)).toBe(true);
});

it("sizes a folded tie: others besides the user, and shared points and payout only when all match", () => {
  const entry = (name: string, points: number, payoutCents: number | null) => ({
    name,
    rank: 1,
    points,
    payoutCents,
  });
  const contestOf = (entries: ReturnType<typeof entry>[]) => ({
    contestId: "c",
    sport: "NFL",
    name: "C",
    startTime: null,
    paidPlaces: null,
    entries,
  });
  const tieOf = (entries: ReturnType<typeof entry>[]) => {
    const item = buildStandings(
      contestOf(entries),
      (e) => e.name === "me",
    ).find((i) => i.kind === "tie");
    return item?.kind === "tie" ? item : null;
  };

  const same = tieOf([
    entry("me", 90, null),
    ...["a", "b", "c", "d"].map((n) => entry(n, 90, null)),
  ]);
  expect(same?.others).toBe(4);
  expect(same?.shared).toEqual({ points: 90, payoutCents: null });

  const mixed = tieOf([
    entry("me", 90, 500),
    ...["a", "b", "c", "d"].map((n) => entry(n, 90, 0)),
  ]);
  expect(mixed?.others).toBe(4);
  expect(mixed?.shared).toBeNull();
});

it("does not call an uncashed entry on the cash line, even with the cash line's points", () => {
  const entry = (name: string, rank: number, points: number) => ({
    name,
    rank,
    points,
    payoutCents: null,
  });
  const finished = {
    contestId: "c",
    sport: "NFL",
    name: "C",
    startTime: null,
    paidPlaces: 2,
    entries: [entry("a", 1, 100), entry("b", 2, 90), entry("me", 3, 90)],
  };
  const [, cashed, missed] = finished.entries;

  expect(distanceToCashLine(finished, cashed)).toEqual({
    kind: "on",
    label: "On the cash line",
  });
  expect(distanceToCashLine(finished, missed)).toEqual({
    kind: "below",
    label: "Missed by 0.00",
  });
});

it("counts only other people as tied with the user, not the user's own entries", () => {
  const entry = (name: string) => ({
    name,
    rank: 1,
    points: 90,
    payoutCents: null,
  });
  const finished = {
    contestId: "c",
    sport: "NFL",
    name: "C",
    startTime: null,
    paidPlaces: null,
    entries: [entry("me"), entry("me (2/2)"), entry("a"), entry("b")],
  };
  const mine = (e: { name: string }) => e.name.startsWith("me");
  const first = finished.entries[0];

  expect(positionOf(finished, first, mine).tiedWith).toBe(2);
  expect(positionOf(finished, first, mine).rankLabel).toBe("T1");
  expect(positionOf(finished, first).tiedWith).toBe(3);
});
