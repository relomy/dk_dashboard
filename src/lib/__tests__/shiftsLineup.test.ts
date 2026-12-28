import { describe, expect, it } from "vitest";
import type { LiveModel } from "../liveModel";
import {
  memoryStorage,
  T0,
  nflModel,
  KEY,
  seededFeed,
  vipItems,
  LAWRENCE,
  HIGBEE,
  pooled,
  lineupOf,
} from "./shiftsTestKit";
import { createShiftsFeed, type ShiftsFeed } from "../shifts";
import { lineupDiff } from "../shiftsDiff";
import { vipsByKey } from "../shiftsDigest";

/* oxlint-disable typescript/no-explicit-any -- Fixtures deliberately model malformed producer payloads. */
const BROWN = "nfl:chase-brown:cin:6100:rb";
const WASHINGTON = "nfl:parker-washington:jax:6500:wr";
const RAMS = "nfl:rams:lar:2600:dst";

/** EmpireMaker2 moves five ranks so that it gets an item; `edit` shapes the lineup and pool. */
function empireModel(edit: (snapshot: any) => void = () => {}): LiveModel {
  return nflModel({ EmpireMaker2: { rank: 506 } }, edit);
}
/* oxlint-enable typescript/no-explicit-any */

/** A VIP's lineup diff over the Summary's comparison. */
function lineupFor(feed: ShiftsFeed, vipKey: string = KEY.empire) {
  const { from, to } = feed.comparison()!;
  return lineupDiff(
    vipsByKey(from.vips).get(vipKey)!.players,
    vipsByKey(to.vips).get(vipKey)!.players,
  );
}

describe("lineup diff", () => {
  it("lists every slot of the lineup, the scoring player first with its own points move", () => {
    const { feed } = seededFeed();
    feed.record(
      empireModel((snapshot) =>
        pooled(snapshot, LAWRENCE, { fantasy_points: 15.44 }),
      ),
      { visit: false },
    );
    const lineup = lineupFor(feed);
    expect(lineup).toHaveLength(9);
    expect(lineup[0]).toMatchObject({
      slot: "QB",
      name: "Trevor Lawrence",
      playerKey: LAWRENCE,
      points: { from: 9.44, to: 15.44 },
      pointsMove: 6,
      locked: { from: false, to: false },
    });
  });

  it("orders changed players by absolute points move, then unchanged players, then still-hidden slots", () => {
    const { feed } = seededFeed();
    feed.record(
      empireModel((snapshot) => {
        pooled(snapshot, LAWRENCE, { fantasy_points: 10.44 });
        pooled(snapshot, BROWN, { fantasy_points: 4.6 });
        pooled(snapshot, RAMS, { fantasy_points: 4 });
      }),
      { visit: false },
    );
    const lineup = lineupFor(feed);
    expect(lineup.map((slot) => [slot.slot, slot.pointsMove])).toEqual([
      ["RB", -5],
      ["QB", 1],
      ["DST", 1],
      ["RB", 0],
      ["WR", 0],
      ["WR", 0],
      ["WR", null],
      ["TE", null],
      ["FLEX", null],
    ]);
    const hidden = lineup.slice(-3);
    expect(
      hidden.every(
        (slot) =>
          slot.locked.to &&
          slot.points.to === null &&
          slot.points.from === null,
      ),
    ).toBe(true);
  });

  it("reports a stats line only when it adds information", () => {
    const { feed } = seededFeed();
    feed.record(
      empireModel((snapshot) => {
        pooled(snapshot, LAWRENCE, { stats_text: "2 TD" });
      }),
      { visit: false },
    );
    expect(lineupFor(feed)[0]).toMatchObject({
      playerKey: LAWRENCE,
      stats: { from: null, to: "2 TD" },
    });
    expect(
      lineupFor(feed)
        .slice(1)
        .every((slot) => slot.stats === undefined),
    ).toBe(true);
  });

  it("reports no stats move when the line is unchanged or has gone", () => {
    const feed = createShiftsFeed({ storage: memoryStorage(), now: () => T0 });
    feed.record(
      nflModel({}, (snapshot) =>
        pooled(snapshot, LAWRENCE, { stats_text: "2 TD" }),
      ),
      { visit: true },
    );
    feed.record(
      empireModel((snapshot) =>
        pooled(snapshot, BROWN, { fantasy_points: 12 }),
      ),
      { visit: false },
    );
    const unchanged = lineupFor(feed).find(
      (slot) => slot.playerKey === LAWRENCE,
    );
    expect(unchanged).toMatchObject({ pointsMove: 0 });
    expect(unchanged?.stats).toBeUndefined();
    feed.record(
      empireModel((snapshot) =>
        pooled(snapshot, LAWRENCE, { stats_text: null }),
      ),
      { visit: false },
    );
    expect(
      lineupFor(feed).find((slot) => slot.playerKey === LAWRENCE)?.stats,
    ).toBeUndefined();
  });

  it("reports a slot reveal as no points to the first points, crediting nothing before it", () => {
    const { feed } = seededFeed();
    feed.record(
      empireModel((snapshot) => {
        lineupOf(snapshot, "EmpireMaker2")[6] = {
          slot: "TE",
          player_key: HIGBEE,
          player_name: "Tyler Higbee",
          is_live: true,
        };
        pooled(snapshot, HIGBEE, { fantasy_points: 4.2 });
      }),
      { visit: false },
    );
    const lineup = lineupFor(feed);
    expect(lineup[0]).toMatchObject({
      slot: "TE",
      name: "Tyler Higbee",
      playerKey: HIGBEE,
      points: { from: null, to: 4.2 },
      pointsMove: 4.2,
      locked: { from: true, to: false },
    });
    expect(lineup.filter((slot) => slot.locked.to)).toHaveLength(2);
  });

  it("treats a swap as no shift and no cross-player points move", () => {
    const { feed } = seededFeed();
    feed.record(
      empireModel((snapshot) => {
        lineupOf(snapshot, "EmpireMaker2")[1] = {
          slot: "RB",
          player_key: BROWN,
          player_name: "Chase Brown",
          is_live: true,
        };
        // Washington (6.5k WR) is swapped for Wicks in the same slot position.
        lineupOf(snapshot, "EmpireMaker2")[4] = {
          slot: "WR",
          player_key: "nfl:dontayvion-wicks:phi:4300:wr",
          player_name: "Dontayvion Wicks",
          is_live: true,
        };
      }),
      { visit: false },
    );
    const swappedIn = lineupFor(feed).find(
      (slot) => slot.name === "Dontayvion Wicks",
    );
    expect(swappedIn).toMatchObject({
      points: { from: null, to: 3.3 },
      pointsMove: null,
      locked: { from: false, to: false },
    });
    expect(lineupFor(feed).some((slot) => slot.playerKey === WASHINGTON)).toBe(
      false,
    );
    expect(lineupFor(feed).every((slot) => (slot.pointsMove ?? 0) === 0)).toBe(
      true,
    );
  });

  it("lets slot position decide when a swap and a reveal share a slot label", () => {
    const { feed } = seededFeed();
    feed.record(
      empireModel((snapshot) => {
        const lineup = lineupOf(snapshot, "EmpireMaker2");
        // The two WR rows after Wilson: Washington was live, the next row was locked.
        lineup[4] = {
          slot: "WR",
          player_key: "nfl:dontayvion-wicks:phi:4300:wr",
          player_name: "Dontayvion Wicks",
          is_live: true,
        };
        lineup[5] = {
          slot: "WR",
          player_key: WASHINGTON,
          player_name: "Parker Washington",
          is_live: true,
        };
        pooled(snapshot, WASHINGTON, { fantasy_points: 7.5 });
      }),
      { visit: false },
    );
    const lineup = lineupFor(feed);
    // Position 5 was locked, so it is a reveal: Washington's whole 7.5 is its move, though he sat in position 4 before.
    const revealed = lineup.find((slot) => slot.playerKey === WASHINGTON);
    expect(revealed).toMatchObject({
      locked: { from: true, to: false },
      points: { from: null, to: 7.5 },
      pointsMove: 7.5,
    });
    // Position 4 changed player: a swap, with no points move.
    const swapped = lineup.find((slot) => slot.name === "Dontayvion Wicks");
    expect(swapped).toMatchObject({
      locked: { from: false, to: false },
      pointsMove: null,
    });
    expect(lineup[0]).toBe(revealed);
  });

  it("gives each VIP its own item for the same player", () => {
    const { feed } = seededFeed();
    feed.record(
      nflModel(
        { EmpireMaker2: { rank: 506 }, Cubbiesftw23: { rank: 1100 } },
        (snapshot) => pooled(snapshot, LAWRENCE, { fantasy_points: 12.44 }),
      ),
      { visit: false },
    );
    expect(
      vipItems(feed)
        .map((item) => item.vipKey)
        .sort(),
    ).toEqual([KEY.cubbies, KEY.empire].sort());
    for (const key of [KEY.cubbies, KEY.empire]) {
      expect(
        lineupFor(feed, key).find((slot) => slot.playerKey === LAWRENCE),
      ).toMatchObject({ pointsMove: 3 });
    }
  });

  it("gives no item for a lineup change alone", () => {
    const { feed } = seededFeed();
    feed.record(
      nflModel({}, (snapshot) =>
        pooled(snapshot, LAWRENCE, { fantasy_points: 20 }),
      ),
      { visit: false },
    );
    expect(feed.feed()).toEqual([]);
  });

  it("measures the lineup from the Seen mark, so it accumulates across polls", () => {
    const { feed } = seededFeed();
    feed.record(
      empireModel((snapshot) =>
        pooled(snapshot, LAWRENCE, { fantasy_points: 11.44 }),
      ),
      { visit: false },
    );
    feed.record(
      empireModel((snapshot) =>
        pooled(snapshot, LAWRENCE, { fantasy_points: 13.44 }),
      ),
      { visit: false },
    );
    expect(lineupFor(feed)[0]).toMatchObject({
      points: { from: 9.44, to: 13.44 },
      pointsMove: 4,
    });
  });
});
