import { describe, expect, it } from "vitest";
import { createShiftsFeed } from "../shifts";
import {
  openOnce,
  poll,
  visit,
  cashLine,
  completed,
  INSIDE,
  KEY,
  memoryStorage,
  MINUTE,
  nflModel,
  OUTSIDE,
  seededFeed,
  showAll,
  T0,
  takenAt,
  vipItems,
} from "./shiftsTestKit";

/** When the user comes back after a long absence, and then again a minute later. */
const BACK = T0 + 138 * MINUTE;
const QUICK = BACK + MINUTE;

describe("a quick return", () => {
  it("keeps shifts that have not been on screen, in the feed, badge and banner", () => {
    const { feed, at } = seededFeed();
    at(BACK);
    visit(feed, nflModel({ EmpireMaker2: INSIDE }));
    at(QUICK);
    visit(feed, nflModel({ EmpireMaker2: INSIDE }));
    expect(feed.feed().length).toBe(1);
    expect(feed.unsurfaced()).toHaveLength(1);
  });

  it("clears the shown shifts and keeps the others", () => {
    const { feed, at } = seededFeed();
    at(BACK);
    const model = nflModel({
      EmpireMaker2: INSIDE,
      Cubbiesftw23: { rank: 1100 },
    });
    visit(feed, model);
    feed.markShown([feed.feed()[0].id]);
    at(QUICK);
    visit(feed, model);
    expect(vipItems(feed).map((item) => item.vipKey)).toEqual([KEY.cubbies]);
  });

  it("keeps a shift that first appears on the return itself", () => {
    const { feed, at } = seededFeed();
    at(T0 + MINUTE);
    visit(feed, nflModel());
    at(T0 + 2 * MINUTE);
    visit(feed, nflModel({ EmpireMaker2: INSIDE }));
    expect(feed.unsurfaced()).toHaveLength(1);
  });

  it("reports what moved since a shift was shown", () => {
    const { feed, at } = seededFeed();
    at(BACK);
    visit(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    showAll(feed);
    at(QUICK);
    visit(feed, nflModel({ EmpireMaker2: { rank: 470 } }));
    expect(vipItems(feed)[0].rank).toEqual({ from: 480, to: 470 });
  });

  it("reports only the crossing made since the last one was shown", () => {
    const { feed, at } = seededFeed();
    at(BACK);
    visit(feed, nflModel({ EmpireMaker2: INSIDE }));
    showAll(feed);
    at(QUICK);
    visit(feed, nflModel({ EmpireMaker2: OUTSIDE }));
    expect(vipItems(feed)[0].crossing?.path).toBe("out");
    expect(feed.unsurfaced()).toHaveLength(1);
  });

  it("clears a shown cash line move and contest state change", () => {
    const { feed, at } = seededFeed();
    at(BACK);
    const model = nflModel({}, (snapshot) => {
      cashLine(33.5, 505)(snapshot);
      completed(snapshot);
    });
    visit(feed, model);
    showAll(feed);
    at(QUICK);
    visit(feed, model);
    expect(feed.feed()).toEqual([]);
  });

  it("keeps a cash line move that was not shown", () => {
    const { feed, at } = seededFeed();
    at(BACK);
    const model = nflModel({}, cashLine(33.5, 505));
    visit(feed, model);
    at(QUICK);
    visit(feed, model);
    expect(feed.feed()).toMatchObject([{ kind: "cash-line" }]);
  });

  it("leaves the Seen mark's time where it is while something is unread", () => {
    const { feed, at } = seededFeed();
    const seenAt = feed.seenSnapshotAt();
    at(BACK);
    const model = nflModel(
      { EmpireMaker2: INSIDE, Cubbiesftw23: { rank: 1100 } },
      takenAt("2026-10-04T18:46:34Z"),
    );
    visit(feed, model);
    feed.markShown([feed.feed()[0].id]);
    at(QUICK);
    visit(feed, model);
    expect(feed.seenSnapshotAt()).toBe(seenAt);
  });

  it("remembers what was shown across a reload", () => {
    const storage = memoryStorage();
    const model = nflModel({ EmpireMaker2: INSIDE });
    const first = createShiftsFeed({ storage, now: () => T0 });
    visit(first, nflModel());
    poll(first, model);
    showAll(first);
    const reloaded = createShiftsFeed({ storage, now: () => T0 + MINUTE });
    visit(reloaded, model);
    expect(reloaded.feed()).toEqual([]);
  });

  it("loads state stored before shown shifts were recorded, treating none as shown", () => {
    const storage = memoryStorage();
    const model = nflModel({ EmpireMaker2: INSIDE });
    const first = createShiftsFeed({ storage, now: () => T0 });
    visit(first, nflModel());
    poll(first, model);
    const [, raw] = [...storage.data.entries()][0];
    expect(Object.keys(JSON.parse(raw) as object)).toEqual([
      "contestKey",
      "seen",
      "last",
      "log",
    ]);
    const reloaded = createShiftsFeed({ storage, now: () => T0 + MINUTE });
    visit(reloaded, model);
    expect(reloaded.unsurfaced()).toHaveLength(1);
  });
});

describe("shown shifts", () => {
  it("stay listed through polls until a quick return", () => {
    const { feed } = seededFeed();
    poll(feed, nflModel({ EmpireMaker2: INSIDE }));
    showAll(feed);
    poll(feed, nflModel({ EmpireMaker2: INSIDE }));
    expect(feed.feed().length).toBe(1);
    expect(feed.unsurfaced()).toHaveLength(1);
  });

  it("are forgotten by opening the Summary", () => {
    const { feed, at } = seededFeed();
    poll(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    showAll(feed);
    openOnce(feed, "nfl");
    poll(feed, nflModel({ EmpireMaker2: { rank: 470 } }));
    at(T0 + MINUTE);
    visit(feed, nflModel({ EmpireMaker2: { rank: 470 } }));
    expect(vipItems(feed)[0].rank).toEqual({ from: 480, to: 470 });
  });
});
