import { describe, expect, it } from "vitest";
import {
  openOnce,
  poll,
  visit,
  modelOf,
  memoryStorage,
  T0,
  feedOver,
  expectQuiet,
  nflModel,
  KEY,
  seededFeed,
  vipItems,
  INSIDE,
} from "./shiftsTestKit";
import { createShiftsFeed, type ShiftsStorage } from "../shifts";

/* oxlint-disable typescript/no-explicit-any -- Fixtures deliberately model malformed producer payloads. */
function otherSlate(snapshot: any) {
  snapshot.sports.cfb.contests[0].name = "Tomorrow Slate";
  snapshot.sports.cfb.contests[0].start_time = "2099-01-01T00:00:00Z";
}
/* oxlint-enable typescript/no-explicit-any */

const throwingStorage: ShiftsStorage = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("quota");
  },
  removeItem: () => {
    throw new Error("blocked");
  },
};

/* oxlint-disable typescript/no-explicit-any -- Fixtures deliberately model malformed producer payloads. */
function withoutVip(name: string) {
  return (snapshot: any) => {
    const contest = snapshot.sports.nfl.contests[0];
    contest.vip_lineups = contest.vip_lineups.filter(
      (vip: any) => vip.display_name !== name,
    );
  };
}
/* oxlint-enable typescript/no-explicit-any */

describe("first build", () => {
  it("seeds from the Live model and returns an empty feed", () => {
    const feed = feedOver(memoryStorage());
    visit(feed, modelOf("cfb"));
    expectQuiet(feed);
  });

  it("stays empty on later builds of the same contest", () => {
    const feed = feedOver(memoryStorage());
    visit(feed, modelOf("cfb"));
    poll(feed, modelOf("cfb"));
    expectQuiet(feed);
  });
});

describe("switching", () => {
  it("seeds clean for a different primary contest and drops the old contest state", () => {
    const storage = memoryStorage();
    const feed = feedOver(storage);
    const oldModel = modelOf("cfb");
    visit(feed, oldModel);
    visit(feed, modelOf("cfb", otherSlate));
    expectQuiet(feed);
    const stored = [...storage.data.values()].join("");
    expect(stored).toContain("Tomorrow Slate");
    expect(stored).not.toContain(oldModel.contest.name);
  });

  it("seeds clean for a different sport", () => {
    const feed = feedOver(memoryStorage());
    visit(feed, modelOf("cfb"));
    visit(feed, modelOf("mlb"));
    expectQuiet(feed);
  });

  it("keeps separate stored state per sport", () => {
    const storage = memoryStorage();
    const feed = feedOver(storage);
    visit(feed, modelOf("cfb"));
    expect(storage.data.size).toBe(1);
    const [[cfbKey, cfbValue]] = [...storage.data.entries()];
    visit(feed, modelOf("mlb"));
    expect(storage.data.size).toBe(2);
    expect(storage.data.get(cfbKey)).toBe(cfbValue);
  });
});

describe("unusable storage", () => {
  it("leaves the feed empty when storage is missing", () => {
    const feed = feedOver(null);
    expect(() => visit(feed, modelOf("cfb"))).not.toThrow();
    expectQuiet(feed);
  });

  it("leaves the feed empty when storage throws", () => {
    const feed = feedOver(throwingStorage);
    expect(() => visit(feed, modelOf("cfb"))).not.toThrow();
    expect(() => openOnce(feed, "cfb")).not.toThrow();
    expect(() => feed.markSurfaced(["x"])).not.toThrow();
    expectQuiet(feed);
  });

  it.each(["{not json", '"a string"', "null", '{"contest":42}', "[]"])(
    "recovers from corrupt stored value %s",
    (corrupt) => {
      const probe = memoryStorage();
      visit(feedOver(probe), modelOf("cfb"));
      const [key] = [...probe.data.keys()];
      const storage = memoryStorage({ [key]: corrupt });
      const feed = feedOver(storage);
      expect(() => visit(feed, modelOf("cfb"))).not.toThrow();
      expectQuiet(feed);
      expect(() => JSON.parse(storage.data.get(key) ?? "")).not.toThrow();
    },
  );
});

describe("acknowledging", () => {
  it("markSurfaced and opening the Summary change nothing on a seeded feed", () => {
    const feed = feedOver(memoryStorage());
    visit(feed, modelOf("cfb"));
    expect(() => feed.markSurfaced(["missing"])).not.toThrow();
    expect(() => openOnce(feed, "cfb")).not.toThrow();
    expectQuiet(feed);
  });
});

describe("net VIP shifts", () => {
  it("reports a VIP rank, points and distance move as from/to pairs", () => {
    const { feed, at } = seededFeed();
    at(T0 + 60_000);
    poll(
      feed,
      nflModel({
        EmpireMaker2: {
          rank: 480,
          pts: 33.5,
          distancePoints: -1.5,
          distanceRank: -20,
        },
      }),
    );
    const [item] = vipItems(feed);
    expect(vipItems(feed)).toHaveLength(1);
    expect(item).toMatchObject({
      kind: "vip",
      vipKey: KEY.empire,
      priority: "normal",
      detectedAt: T0 + 60_000,
      rank: { from: 511, to: 480 },
      points: { from: 30.939999, to: 33.5 },
      distanceToCashPoints: { from: -0.3, to: -1.5 },
      distanceToCashRank: { from: -11, to: -20 },
    });
    expect(typeof item.id).toBe("string");
    expect(feed.feed().length).toBe(1);
  });

  it.each([
    ["rank", { rank: 512 }],
    ["points", { pts: 31.9 }],
    ["distance to cash", { distancePoints: -0.6, distanceRank: -10 }],
  ])("ignores a %s move below its threshold", (_label, change) => {
    const { feed } = seededFeed();
    poll(feed, nflModel({ EmpireMaker2: change }));
    expect(feed.feed()).toEqual([]);
    expect(feed.feed().length).toBe(0);
  });

  it.each([
    ["rank", { rank: 513 }],
    ["points", { pts: 31.94 }],
    ["distance to cash in points", { distancePoints: 0.7 }],
    ["distance to cash in ranks", { distanceRank: -9 }],
  ])("reports a %s move that exactly meets its threshold", (_label, change) => {
    const { feed } = seededFeed();
    poll(feed, nflModel({ EmpireMaker2: change }));
    expect(vipItems(feed)).toHaveLength(1);
  });

  it("measures from the Seen mark, so moves accumulate across polls and a return to the Seen mark vanishes", () => {
    const { feed } = seededFeed();
    poll(feed, nflModel({ EmpireMaker2: { rank: 510 } }));
    expect(feed.feed()).toEqual([]);
    poll(feed, nflModel({ EmpireMaker2: { rank: 508 } }));
    expect(vipItems(feed)[0].rank).toEqual({ from: 511, to: 508 });
    poll(feed, nflModel());
    expect(feed.feed()).toEqual([]);
  });

  it("orders items by the largest absolute rank move, with one item per VIP", () => {
    const { feed } = seededFeed();
    poll(
      feed,
      nflModel({
        EmpireMaker2: { rank: 505, pts: 40 },
        Cubbiesftw23: { rank: 1100 },
        tuck8989: { rank: 800 },
      }),
    );
    expect(vipItems(feed).map((item) => item.vipKey)).toEqual([
      KEY.cubbies,
      KEY.tuck,
      KEY.empire,
    ]);
    expect(feed.feed().length).toBe(3);
  });

  it("ignores a VIP that appears only in the current model", () => {
    const { feed } = seededFeed();
    poll(
      feed,
      nflModel({ EmpireMaker2: { rank: 400 } }, (snapshot) => {
        const contest = snapshot.sports.nfl.contests[0];
        contest.vip_lineups.push({
          ...structuredClone(contest.vip_lineups[0]),
          entry_key: "new-1",
          vip_entry_key: "new-1",
          display_name: "NewVip",
        });
      }),
    );
    expect(vipItems(feed).map((item) => item.vipKey)).toEqual([KEY.empire]);
  });

  it("ignores a VIP that is missing from the current model", () => {
    const { feed } = seededFeed();
    poll(
      feed,
      nflModel({}, (snapshot) => {
        const contest = snapshot.sports.nfl.contests[0];
        contest.vip_lineups = contest.vip_lineups.filter(
          (vip: { display_name: string }) =>
            vip.display_name !== "EmpireMaker2",
        );
      }),
    );
    expect(feed.feed()).toEqual([]);
    expect(feed.feed().length).toBe(0);
  });

  it("keeps the Seen mark across feed instances over the same storage", () => {
    const storage = memoryStorage();
    visit(createShiftsFeed({ storage, now: () => T0 }), nflModel());
    const later = createShiftsFeed({ storage, now: () => T0 + 60_000 });
    poll(later, nflModel({ EmpireMaker2: { rank: 400 } }));
    expect(vipItems(later).map((item) => item.vipKey)).toEqual([KEY.empire]);
  });

  it("gives each item an id that is stable across polls", () => {
    const { feed } = seededFeed();
    poll(feed, nflModel({ EmpireMaker2: { rank: 400 } }));
    const first = feed.feed()[0].id;
    poll(feed, nflModel({ EmpireMaker2: { rank: 390 } }));
    expect(feed.feed()[0].id).toBe(first);
  });
});

describe("a VIP added or removed mid-session", () => {
  it("baselines the VIP at its first appearance, quietly, then reports its later moves", () => {
    const storage = memoryStorage();
    const first = createShiftsFeed({ storage, now: () => T0 });
    visit(first, nflModel({}, withoutVip("Cubbiesftw23")));
    const later = createShiftsFeed({ storage, now: () => T0 + 60_000 });
    poll(later, nflModel());
    expectQuiet(later);
    poll(later, nflModel({ Cubbiesftw23: { rank: 1000 } }));
    expect(vipItems(later)).toHaveLength(1);
    expect(vipItems(later)[0]).toMatchObject({
      vipKey: KEY.cubbies,
      rank: { from: 1014, to: 1000 },
    });
  });

  it("reports a cash crossing by a VIP after it was added", () => {
    const storage = memoryStorage();
    visit(
      createShiftsFeed({ storage, now: () => T0 }),
      nflModel({}, withoutVip("EmpireMaker2")),
    );
    const feed = createShiftsFeed({ storage, now: () => T0 + 60_000 });
    poll(feed, nflModel());
    expectQuiet(feed);
    poll(feed, nflModel({ EmpireMaker2: INSIDE }));
    expect(vipItems(feed)[0]).toMatchObject({
      vipKey: KEY.empire,
      priority: "high",
      crossing: { path: "in" },
    });
  });

  it("drops a removed VIP quietly and baselines it afresh when it returns", () => {
    const { feed } = seededFeed();
    poll(feed, nflModel({}, withoutVip("EmpireMaker2")));
    expectQuiet(feed);
    poll(feed, nflModel({ EmpireMaker2: { rank: 400 } }));
    expectQuiet(feed);
    poll(feed, nflModel({ EmpireMaker2: { rank: 300 } }));
    expect(vipItems(feed)[0]).toMatchObject({ rank: { from: 400, to: 300 } });
  });
});

describe("subscribing to the feed", () => {
  it("notifies a subscriber after a build is recorded, with the feed already updated", () => {
    const { feed } = seededFeed();
    const seenCounts: number[] = [];
    feed.subscribe(() => seenCounts.push(feed.feed().length));
    poll(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    expect(seenCounts).toEqual([1]);
  });

  it("notifies a subscriber after the feed is marked seen, with the feed already empty", () => {
    const { feed } = seededFeed();
    poll(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    const seenCounts: number[] = [];
    feed.subscribe(() => seenCounts.push(feed.feed().length));
    openOnce(feed, "nfl");
    expect(seenCounts).toEqual([0]);
  });

  it("notifies a subscriber after items are marked surfaced, with the items already surfaced", () => {
    const { feed } = seededFeed();
    poll(feed, nflModel({ EmpireMaker2: INSIDE }));
    const unsurfaced: number[] = [];
    feed.subscribe(() => unsurfaced.push(feed.unsurfaced().length));
    feed.markSurfaced([feed.feed()[0].id]);
    expect(unsurfaced).toEqual([0]);
  });

  it("stops notifying once unsubscribed", () => {
    const { feed } = seededFeed();
    let calls = 0;
    const unsubscribe = feed.subscribe(() => calls++);
    unsubscribe();
    poll(feed, nflModel({ EmpireMaker2: { rank: 480 } }));
    expect(calls).toBe(0);
  });
});
