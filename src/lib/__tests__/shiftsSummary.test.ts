import { describe, expect, it } from "vitest";
import { createShiftsFeed, reasonText, summaryVips } from "../shifts";
import {
  cashLine,
  INSIDE,
  KEY,
  memoryStorage,
  MINUTE,
  nflModel,
  OUTSIDE,
  seededFeed,
  T0,
  takenAt,
} from "./shiftsTestKit";

describe("the reason sentence", () => {
  it.each([
    ["out", 12.3, 23.52, "Scored 12.30, but the line rose 23.52"],
    ["out", 0, 5, "Scored nothing while the line rose 5.00"],
    ["out", -3, 5, "Lost 3.00 while the line rose 5.00"],
    ["out", -3, 0, "Lost 3.00 and the line held"],
    ["out", -8, -2, "Lost 8.00 while the line fell 2.00"],
    ["in", 37.5, 23.52, "Scored 37.50 while the line rose 23.52"],
    ["in", 0, -4, "Scored nothing while the line fell 4.00"],
    ["in", -1, -4, "Lost 1.00, but the line fell 4.00"],
    ["in", 6, 0, "Scored 6.00 and the line held"],
    ["in then out", 4, 9, "Scored 4.00 while the line rose 9.00"],
    ["in", null, 5, "The line rose 5.00"],
    ["out", 12.3, null, "Scored 12.30"],
    ["out", null, null, ""],
  ] as const)("%s, scored %s, line %s", (path, scored, lineChange, text) => {
    expect(reasonText({ path, scored, lineChange })).toBe(text);
  });
});

const rows = (feed: ReturnType<typeof createShiftsFeed>) =>
  summaryVips(feed.comparison()!);
const row = (feed: ReturnType<typeof createShiftsFeed>, key: string) =>
  rows(feed).find((vip) => vip.key === key)!;

/** A feed that has seen T0, then built a crossing into cashing: unread. */
function crossedFeed() {
  const kit = seededFeed();
  kit.at(T0 + MINUTE);
  kit.feed.record(nflModel({ EmpireMaker2: INSIDE }), { visit: false });
  return kit;
}

describe("opening the Summary", () => {
  it("clears the unread shifts and keeps comparing from before", () => {
    const { feed } = crossedFeed();
    expect(feed.unseenCount()).toBe(1);
    feed.holdPage();
    feed.openSummary("nfl");
    expect(feed.unseenCount()).toBe(0);
    expect(feed.unsurfaced()).toEqual([]);
    expect(feed.awaySummary()).toBeNull();
    expect(row(feed, KEY.empire)).toMatchObject({ shifted: true, path: "in" });
  });

  it("updates the held comparison on polls, from the same starting point", () => {
    const { feed, at } = crossedFeed();
    feed.holdPage();
    feed.openSummary("nfl");
    at(T0 + 2 * MINUTE);
    feed.record(nflModel({ EmpireMaker2: OUTSIDE }), { visit: false });
    // Unread again, and held from before the first open.
    expect(feed.unseenCount()).toBe(1);
    expect(row(feed, KEY.empire).path).toBe("in then out");
    feed.openSummary("nfl");
    expect(feed.unseenCount()).toBe(0);
    expect(row(feed, KEY.empire).path).toBe("in then out");
  });

  it("settles: opening again with nothing new tells nobody", () => {
    const { feed } = crossedFeed();
    feed.openSummary("nfl");
    let notified = 0;
    feed.subscribe(() => notified++);
    feed.openSummary("nfl");
    expect(notified).toBe(0);
  });

  it("does nothing for a sport the feed is not following", () => {
    const { feed } = crossedFeed();
    feed.openSummary("cfb");
    expect(feed.unseenCount()).toBe(1);
  });

  it("keeps the Seen mark's time until the page is left", async () => {
    const { feed } = seededFeed();
    const before = feed.seenSnapshotAt();
    feed.record(nflModel({}, takenAt("2026-10-04T18:46:34Z")), {
      visit: false,
    });
    const leave = feed.holdPage();
    feed.openSummary("nfl");
    expect(feed.seenSnapshotAt()).toBe(before);
    leave();
    await Promise.resolve();
    expect(feed.seenSnapshotAt()).toBe("2026-10-04T18:46:34Z");
  });

  it("drops the starting point once left, but not on an immediate remount", async () => {
    const { feed } = crossedFeed();
    const leave = feed.holdPage();
    feed.openSummary("nfl");
    leave();
    const again = feed.holdPage();
    await Promise.resolve();
    expect(row(feed, KEY.empire).shifted).toBe(true);
    again();
    await Promise.resolve();
    expect(row(feed, KEY.empire).shifted).toBe(false);
  });
});

describe("the Summary rows", () => {
  it("put crossings first, then the biggest move in points to cash, then the unmoved", () => {
    const { feed } = seededFeed();
    feed.record(
      nflModel({
        Cubbiesftw23: { rank: 1100 },
        tuck8989: INSIDE,
      }),
      { visit: false },
    );
    const list = rows(feed);
    expect(list[0]).toMatchObject({ key: KEY.tuck, path: "in" });
    expect(list.map((vip) => vip.shifted)).toEqual(
      [...list.map((vip) => vip.shifted)].sort((a, b) => Number(b) - Number(a)),
    );
  });

  it("takes the line's move from the VIP's own points and distance to cash", () => {
    const { feed } = seededFeed();
    feed.record(nflModel({}, cashLine(33.5, 505)), { visit: false });
    const vip = row(feed, KEY.empire);
    const { points, margin } = vip;
    expect(vip.lineChange).toBeCloseTo(
      points.to! - margin.to! - (points.from! - margin.from!),
    );
  });
});

describe("a first build", () => {
  it("compares the build with itself", () => {
    const feed = createShiftsFeed({
      storage: memoryStorage(),
      now: () => T0,
    });
    expect(feed.comparison()).toBeNull();
    feed.record(nflModel(), { visit: true });
    expect(rows(feed).every((vip) => !vip.shifted)).toBe(true);
  });
});
