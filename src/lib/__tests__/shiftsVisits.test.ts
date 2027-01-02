import { describe, expect, it } from "vitest";
import {
  openOnce,
  poll,
  visit,
  completed,
  modelOf,
  memoryStorage,
  T0,
  expectQuiet,
  nflModel,
  seededFeed,
  showAll,
  vipItems,
  INSIDE,
  MINUTE,
} from "./shiftsTestKit";
import { createShiftsFeed, passedSeenMark, seenMarkState } from "../shifts";

/** A feed seeded at T0 whose VIP then moved at T0 + 1 min (a poll), leaving one unseen item. */
function feedWithUnseen() {
  const { feed, at } = seededFeed();
  at(T0 + MINUTE);
  poll(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
  showAll(feed);
  return { feed, at };
}

describe("visits after a short absence", () => {
  it("advances the Seen mark silently, leaving nothing unseen and no summary", () => {
    const { feed, at } = feedWithUnseen();
    at(T0 + 1 * MINUTE + 9 * MINUTE);
    visit(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    expectQuiet(feed);
  });

  it("measures later moves from the advanced Seen mark", () => {
    const { feed, at } = feedWithUnseen();
    at(T0 + 5 * MINUTE);
    visit(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    at(T0 + 6 * MINUTE);
    poll(feed, nflModel({ EmpireMaker2: { rank: 470 } }));
    expect(vipItems(feed)[0].rank).toEqual({ from: 480, to: 470 });
  });

  it("also acknowledges a cash crossing, clearing the High priority items", () => {
    const { feed, at } = seededFeed();
    at(T0 + MINUTE);
    poll(feed, nflModel({ EmpireMaker2: INSIDE }));
    expect(feed.unsurfaced()).toHaveLength(1);
    showAll(feed);
    at(T0 + 2 * MINUTE);
    visit(feed, nflModel({ EmpireMaker2: INSIDE }));
    expectQuiet(feed);
  });
});

describe("visits after a middling absence", () => {
  it("lets shifts accumulate as unseen, with no summary", () => {
    const { feed, at } = feedWithUnseen();
    at(T0 + MINUTE + 10 * MINUTE);
    visit(feed, nflModel({ EmpireMaker2: { rank: 470 } }));
    expect(vipItems(feed)[0].rank).toEqual({ from: 511, to: 470 });
    expect(feed.feed().length).toBe(1);
    expect(feed.awaySummary()).toBeNull();
  });

  it("still accumulates just under the summary duration", () => {
    const { feed, at } = feedWithUnseen();
    at(T0 + MINUTE + 29 * MINUTE + 59_000);
    visit(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    expect(feed.feed().length).toBe(1);
    expect(feed.awaySummary()).toBeNull();
  });
});

describe("visits after a long absence", () => {
  it("sets the flag with the minutes away", () => {
    const { feed, at } = feedWithUnseen();
    at(T0 + MINUTE + 30 * MINUTE);
    visit(
      feed,
      nflModel({ EmpireMaker2: { rank: 480 }, Cubbiesftw23: { rank: 1100 } }),
    );
    expect(feed.awaySummary()).toEqual({ minutesAway: 30 });
    expect(feed.feed().length).toBe(2);
  });

  it("measures the absence from the previous build, not from the Seen mark", () => {
    const { feed, at } = feedWithUnseen();
    at(T0 + 3 * 60 * MINUTE);
    visit(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    expect(feed.awaySummary()?.minutesAway).toBe(179);
  });

  it("sets the flag even when nothing moved", () => {
    const { feed, at } = seededFeed();
    at(T0 + 45 * MINUTE);
    visit(feed, nflModel());
    expect(feed.feed()).toEqual([]);
    expect(feed.awaySummary()).toEqual({ minutesAway: 45 });
  });

  it("leaves the flag unset for a completed contest, which has no cash line to cross", () => {
    const { feed, at } = seededFeed();
    at(T0 + 45 * MINUTE);
    visit(feed, nflModel({}, completed));
    expect(feed.awaySummary()).toBeNull();
  });

  it("does not advance the Seen mark", () => {
    const { feed, at } = feedWithUnseen();
    at(T0 + 40 * MINUTE);
    visit(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    at(T0 + 41 * MINUTE);
    poll(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    expect(vipItems(feed)[0].rank).toEqual({ from: 511, to: 480 });
  });

  it("keeps the flag through polls and recomputes it on the next visit", () => {
    const { feed, at } = feedWithUnseen();
    at(T0 + 40 * MINUTE);
    visit(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    at(T0 + 41 * MINUTE);
    poll(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    expect(feed.awaySummary()).toEqual({ minutesAway: 39 });
    at(T0 + 42 * MINUTE);
    visit(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    expect(feed.awaySummary()).toBeNull();
  });

  it("drops the flag when the feed moves to another sport, since it described the first", () => {
    let clock = T0;
    const feed = createShiftsFeed({
      storage: memoryStorage(),
      now: () => clock,
    });
    visit(feed, modelOf("cfb"));
    visit(feed, nflModel());
    clock = T0 + 40 * MINUTE;
    visit(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    expect(feed.awaySummary()).not.toBeNull();
    poll(feed, modelOf("cfb"));
    expect(feed.awaySummary()).toBeNull();
  });

  it("reads the previous build from stored state, so a fresh feed instance sees the absence", () => {
    const storage = memoryStorage();
    visit(createShiftsFeed({ storage, now: () => T0 }), nflModel());
    const later = createShiftsFeed({
      storage,
      now: () => T0 + 2 * 60 * MINUTE,
    });
    visit(later, nflModel({ EmpireMaker2: { rank: 480 } }));
    expect(later.awaySummary()).toEqual({ minutesAway: 120 });
  });
});

describe("polls while the tab stays visible", () => {
  it("never advance the Seen mark, however long the absence", () => {
    const { feed, at } = feedWithUnseen();
    for (const minutes of [5, 20, 60, 600]) {
      at(T0 + minutes * MINUTE);
      poll(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
      expect(feed.feed().length).toBe(1);
      expect(feed.awaySummary()).toBeNull();
    }
  });
});

describe("opening the Summary", () => {
  it("advances the Seen mark to now, so the feed empties and later moves measure from here", () => {
    const { feed, at } = feedWithUnseen();
    at(T0 + 2 * MINUTE);
    openOnce(feed, "nfl");
    expectQuiet(feed);
    at(T0 + 3 * MINUTE);
    poll(feed, nflModel({ EmpireMaker2: { rank: 470 } }));
    expect(vipItems(feed)[0].rank).toEqual({ from: 480, to: 470 });
  });

  it("clears the High priority log, but a surfaced item stays listed until then", () => {
    const { feed } = seededFeed();
    poll(feed, nflModel({ EmpireMaker2: INSIDE }));
    feed.markSurfaced([feed.feed()[0].id]);
    poll(feed, nflModel({ EmpireMaker2: INSIDE }));
    expect(feed.feed()).toHaveLength(1);
    openOnce(feed, "nfl");
    poll(feed, nflModel({ EmpireMaker2: INSIDE }));
    expectQuiet(feed);
  });

  it("persists across feed instances", () => {
    const storage = memoryStorage();
    const first = createShiftsFeed({ storage, now: () => T0 });
    visit(first, nflModel());
    poll(first, nflModel({ EmpireMaker2: { rank: 480 } }));
    openOnce(first, "nfl");
    const second = createShiftsFeed({ storage, now: () => T0 + MINUTE });
    poll(second, nflModel({ EmpireMaker2: { rank: 480 } }));
    expectQuiet(second);
  });

  it("clears the away summary", () => {
    const { feed, at } = feedWithUnseen();
    at(T0 + 40 * MINUTE);
    visit(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    openOnce(feed, "nfl");
    expect(feed.awaySummary()).toBeNull();
  });
});

describe("items left unsurfaced", () => {
  it("are exposed again on the next load, and reading the outputs never surfaces them", () => {
    const storage = memoryStorage();
    const first = createShiftsFeed({ storage, now: () => T0 });
    visit(first, nflModel());
    poll(first, nflModel({ EmpireMaker2: INSIDE }));
    first.unsurfaced();
    first.feed();
    expect(first.unsurfaced()).toHaveLength(1);
    const reloaded = createShiftsFeed({ storage, now: () => T0 + 15 * MINUTE });
    visit(reloaded, nflModel({ EmpireMaker2: INSIDE }));
    expect(reloaded.unsurfaced()).toHaveLength(1);
  });
});

describe("the Seen mark's snapshot time", () => {
  const SEEN_AT = "2026-10-04T18:41:34Z";
  const LATER_AT = "2026-10-04T18:46:34Z";

  it("is null before the feed has been recorded", () => {
    expect(
      createShiftsFeed({
        storage: memoryStorage(),
        now: () => T0,
      }).seenSnapshotAt(),
    ).toBeNull();
  });

  it("is the snapshot time of the build the Seen mark was seeded from", () => {
    const { feed } = seededFeed();
    expect(feed.seenSnapshotAt()).toBe(SEEN_AT);
  });

  it("stays put on a later build, and on opening the Summary", () => {
    const { feed } = seededFeed();
    poll(
      feed,
      nflModel({}, (snapshot) => (snapshot.snapshot_at = LATER_AT)),
    );
    expect(feed.seenSnapshotAt()).toBe(SEEN_AT);
    // Opening the Summary holds the time it compares from; a fresh feed reads where the mark moved to.
    openOnce(feed, "nfl");
    expect(feed.seenSnapshotAt()).toBe(SEEN_AT);
  });

  it("moves when a quick visit advances the Seen mark on its own", () => {
    const { feed, at } = seededFeed();
    at(T0 + 60_000);
    visit(
      feed,
      nflModel({}, (snapshot) => (snapshot.snapshot_at = LATER_AT)),
    );
    expect(feed.seenSnapshotAt()).toBe(LATER_AT);
  });

  it("is read-only: reading it writes nothing to storage", () => {
    const storage = memoryStorage();
    const feed = createShiftsFeed({ storage, now: () => T0 });
    visit(feed, nflModel());
    const before = [...storage.data.entries()];
    feed.seenSnapshotAt();
    feed.seenSnapshotAt();
    expect([...storage.data.entries()]).toEqual(before);
  });

  it("notifies subscribers when the Seen mark moves", () => {
    const { feed } = seededFeed();
    let notified = 0;
    feed.subscribe(() => notified++);
    openOnce(feed, "nfl");
    expect(notified).toBe(1);
  });
});

describe("the mark a Shifts link passes on", () => {
  it("comes back out of the router state it went into", () => {
    expect(passedSeenMark(seenMarkState("2026-10-04T18:00:00Z"))).toBe(
      "2026-10-04T18:00:00Z",
    );
  });

  it.each([
    null,
    undefined,
    "text",
    {},
    { shiftsSeenAt: 5 },
    { shiftsSeenAt: "soon" },
  ])("is ignored when the state is %j", (state) => {
    expect(passedSeenMark(state)).toBeNull();
  });
});
