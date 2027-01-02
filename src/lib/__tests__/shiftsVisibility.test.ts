import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createShiftsFeed, VISIT_SETTLE_MS } from "../shifts";
import {
  INSIDE,
  memoryStorage,
  MINUTE,
  nflModel,
  T0,
  takenAt,
} from "./shiftsTestKit";

beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
});
afterEach(() => {
  vi.useRealTimers();
});

/** A feed on the fake clock that has recorded its first build. */
function openedFeed() {
  const storage = memoryStorage();
  const feed = createShiftsFeed({ storage });
  const first = nflModel();
  feed.record(first);
  return { feed, first, storage };
}

const later = () => nflModel({}, takenAt("2026-10-04T18:46:34Z"));

/** Hides the tab for `minutes`, then brings it back. */
function away(feed: ReturnType<typeof createShiftsFeed>, minutes: number) {
  feed.setVisible(false);
  vi.advanceTimersByTime(minutes * MINUTE);
  feed.setVisible(true);
}

describe("what counts as a visit", () => {
  it("is the first build, even in a tab opened hidden", () => {
    const { storage } = openedFeed();
    vi.advanceTimersByTime(40 * MINUTE);
    const feed = createShiftsFeed({ storage });
    feed.setVisible(false);
    feed.record(nflModel());
    expect(feed.awaySummary()).toEqual({ minutesAway: 40 });
  });

  it("is not a poll", () => {
    const { feed } = openedFeed();
    vi.advanceTimersByTime(40 * MINUTE);
    feed.record(later());
    expect(feed.awaySummary()).toBeNull();
  });

  it("is not a poll that arrives while the tab is hidden", () => {
    const { feed } = openedFeed();
    feed.setVisible(false);
    vi.advanceTimersByTime(40 * MINUTE);
    feed.record(later());
    expect(feed.awaySummary()).toBeNull();
  });

  it("is the first build after the tab returns, and only that one", () => {
    const { feed } = openedFeed();
    away(feed, 40);
    feed.record(later());
    expect(feed.awaySummary()).toEqual({ minutesAway: 40 });
    vi.advanceTimersByTime(40 * MINUTE);
    feed.record(nflModel());
    expect(feed.awaySummary()).toEqual({ minutesAway: 40 });
  });

  it("is not a report that the tab is visible when it already was", () => {
    const { feed } = openedFeed();
    vi.advanceTimersByTime(40 * MINUTE);
    feed.setVisible(true);
    vi.advanceTimersByTime(VISIT_SETTLE_MS);
    expect(feed.awaySummary()).toBeNull();
  });
});

describe("a quick return", () => {
  it("clears what was shown", () => {
    const { feed } = openedFeed();
    feed.record(nflModel({ EmpireMaker2: INSIDE }));
    feed.markShown(feed.feed().map((item) => item.id));
    away(feed, 5);
    feed.record(nflModel({ EmpireMaker2: INSIDE }));
    expect(feed.feed()).toEqual([]);
  });

  it("keeps what was only reported while hidden", () => {
    const { feed } = openedFeed();
    feed.record(nflModel({ EmpireMaker2: INSIDE }));
    feed.setVisible(false);
    feed.markShown(feed.feed().map((item) => item.id));
    feed.setVisible(true);
    feed.record(nflModel({ EmpireMaker2: INSIDE }));
    expect(feed.feed()).toHaveLength(1);
  });
});

describe("the wait for a fresh build", () => {
  it("records the current build as the visit when none arrives", () => {
    const { feed } = openedFeed();
    away(feed, 40);
    vi.advanceTimersByTime(VISIT_SETTLE_MS - 1);
    expect(feed.awaySummary()).toBeNull();
    vi.advanceTimersByTime(1);
    expect(feed.awaySummary()).toEqual({ minutesAway: 40 });
  });

  it("is over once a fresh build arrives", () => {
    const { feed } = openedFeed();
    away(feed, 40);
    feed.record(later());
    const notified = vi.fn();
    feed.subscribe(notified);
    vi.advanceTimersByTime(VISIT_SETTLE_MS);
    expect(notified).not.toHaveBeenCalled();
  });

  it("goes on when the tab is hidden again", () => {
    const { feed } = openedFeed();
    away(feed, 40);
    feed.setVisible(false);
    vi.advanceTimersByTime(VISIT_SETTLE_MS);
    expect(feed.awaySummary()).toEqual({ minutesAway: 40 });
  });

  it("records nothing while the sport has no build", () => {
    const { feed } = openedFeed();
    feed.record(null);
    away(feed, 40);
    vi.advanceTimersByTime(VISIT_SETTLE_MS);
    expect(feed.awaySummary()).toBeNull();
    // The return is still owed to the next build.
    feed.record(later());
    expect(feed.awaySummary()).toEqual({ minutesAway: 40 });
  });

  it("is cancelled by stop, and the feed carries on", () => {
    const { feed } = openedFeed();
    away(feed, 40);
    feed.stop();
    vi.advanceTimersByTime(VISIT_SETTLE_MS);
    expect(feed.awaySummary()).toBeNull();
    feed.record(later());
    expect(feed.awaySummary()).toEqual({ minutesAway: 40 });
  });
});

describe("the same build again", () => {
  it("is ignored, also after the sport had none for a while", () => {
    const { feed, first } = openedFeed();
    const notified = vi.fn();
    feed.subscribe(notified);
    feed.record(first);
    feed.record(null);
    feed.record(first);
    expect(notified).not.toHaveBeenCalled();
  });
});

describe("a Summary on screen", () => {
  it("waits for the tab to be visible before marking things seen", () => {
    const { feed } = openedFeed();
    feed.setVisible(false);
    feed.showSummary("nfl");
    feed.record(nflModel({ EmpireMaker2: INSIDE }));
    expect(feed.feed()).toHaveLength(1);
    feed.setVisible(true);
    expect(feed.feed()).toEqual([]);
  });

  it("marks each build seen until it leaves", () => {
    const { feed } = openedFeed();
    const leave = feed.showSummary("nfl");
    feed.record(nflModel({ EmpireMaker2: INSIDE }));
    expect(feed.feed()).toEqual([]);
    leave();
    feed.record(nflModel({ EmpireMaker2: { rank: 480 } }));
    expect(feed.feed()).toHaveLength(1);
  });
});
