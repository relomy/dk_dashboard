import { describe, expect, it } from "vitest";
import type { LiveLineupPlayer } from "../liveModel";
import {
  groupLineup,
  averageLineupOwnership,
  lineupOwnershipHint,
} from "../livePresentation";

/** A lineup of `known` slots with ownership and `unknown` ones without, as locked slots are. */
const slots = (known: number, unknown = 0) => [
  ...Array.from({ length: known }, () => ({ ownershipPct: 10 })),
  ...Array.from({ length: unknown }, () => ({ ownershipPct: null })),
];

describe("lineup ownership hint", () => {
  it("calls an average of 50% a slot or more chalky, 20% or less contrarian, otherwise balanced", () => {
    expect(lineupOwnershipHint(400, slots(8))).toBe("chalky");
    expect(lineupOwnershipHint(445.6, slots(8))).toBe("chalky");
    expect(lineupOwnershipHint(160, slots(8))).toBe("contrarian");
    expect(lineupOwnershipHint(100, slots(8))).toBe("contrarian");
    expect(lineupOwnershipHint(240, slots(8))).toBe("balanced");
  });

  it("has no hint without ownership or slots", () => {
    expect(lineupOwnershipHint(null, slots(8))).toBeNull();
    expect(lineupOwnershipHint(200, slots(0, 8))).toBeNull();
  });
});

describe("lineup grouping", () => {
  const player = (
    name: string,
    gameStatus: LiveLineupPlayer["gameStatus"],
  ): LiveLineupPlayer => ({
    key: name,
    slot: "FLEX",
    name,
    playerKey: null,
    team: null,
    position: null,
    gameInfo: null,
    locked: false,
    gameStatus,
    points: null,
    projection: null,
    clock: null,
    matchup: null,
    ownershipPct: null,
    value: null,
    salary: null,
    valueIcon: null,
    stats: null,
    liveGolf: null,
  });

  it("groups by game status, keeping lineup order, with no game status counting as yet to play", () => {
    const groups = groupLineup([
      player("a", "final"),
      player("b", "pre-game"),
      player("c", "in-progress"),
      player("d", null),
      player("e", "in-progress"),
    ]);

    expect(
      groups.map((group) => [group.label, group.players.map((p) => p.name)]),
    ).toEqual([
      ["Playing now", ["c", "e"]],
      ["Yet to play", ["b", "d"]],
      ["Final", ["a"]],
    ]);
  });

  it("drops empty groups", () => {
    expect(
      groupLineup([player("a", "final")]).map((group) => group.label),
    ).toEqual(["Final"]);
    expect(groupLineup([])).toEqual([]);
  });
});

describe("averageLineupOwnership", () => {
  it("divides summed ownership by the slot count when every slot's is known", () => {
    expect(averageLineupOwnership(333.19, slots(8))).toBeCloseTo(41.65, 2);
  });

  it("divides by the slots whose ownership is known", () => {
    expect(averageLineupOwnership(530.52, slots(7, 2))).toBeCloseTo(75.79, 2);
    expect(lineupOwnershipHint(350, slots(7, 2))).toBe("chalky");
  });

  it("is null without ownership or a known slot", () => {
    expect(averageLineupOwnership(null, slots(8))).toBeNull();
    expect(averageLineupOwnership(100, slots(0))).toBeNull();
    expect(averageLineupOwnership(0, slots(0, 9))).toBeNull();
  });
});
