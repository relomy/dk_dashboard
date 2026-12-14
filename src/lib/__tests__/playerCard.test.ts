import { describe, expect, it } from "vitest";
import { slotChip, valuePillState, type ValuePillInput } from "../liveModel";

const live: ValuePillInput = {
  sport: "nba",
  slot: "PG",
  gameStatus: "in-progress",
  value: 3,
  projection: 50,
  salary: 10000,
};

describe("valuePillState", () => {
  it("final uses the actual value's tier", () => {
    expect(
      valuePillState({ ...live, gameStatus: "final", value: 8.2 }),
    ).toEqual({ kind: "final", tier: "elite" });
  });

  it("final with no value has an unknown tier", () => {
    expect(
      valuePillState({ ...live, gameStatus: "final", value: null }),
    ).toEqual({ kind: "final", tier: "unknown" });
  });

  it("final Captain still shows the value's tier", () => {
    expect(
      valuePillState({
        ...live,
        gameStatus: "final",
        slot: "CPT",
        value: 5.5,
      }),
    ).toEqual({ kind: "final", tier: "strong" });
  });

  it("final golfer still shows the value's tier", () => {
    expect(
      valuePillState({
        ...live,
        sport: "golf",
        slot: "G",
        gameStatus: "final",
        value: 8.2,
      }),
    ).toEqual({ kind: "final", tier: "elite" });
  });

  it("live with a projection uses the projected tier (pace)", () => {
    expect(valuePillState(live)).toEqual({
      kind: "live-projected",
      tier: "strong",
    });
  });

  it("live without a projection is outlined", () => {
    expect(valuePillState({ ...live, projection: null })).toEqual({
      kind: "live-outlined",
    });
  });

  it.each([null, 0])("live with %s salary is outlined", (salary) => {
    expect(valuePillState({ ...live, salary })).toEqual({
      kind: "live-outlined",
    });
  });

  it("live with no value is outlined, not tinted", () => {
    expect(valuePillState({ ...live, value: null })).toEqual({
      kind: "live-outlined",
    });
  });

  it("live golf with surrounding whitespace in the sport is outlined", () => {
    expect(valuePillState({ ...live, sport: " golf ", slot: "G" })).toEqual({
      kind: "live-outlined",
    });
  });

  it("pre-game is hidden", () => {
    expect(valuePillState({ ...live, gameStatus: "pre-game" })).toEqual({
      kind: "hidden",
    });
  });

  it("a missing game status is hidden", () => {
    expect(valuePillState({ ...live, gameStatus: null })).toEqual({
      kind: "hidden",
    });
  });

  it("a live Showdown Captain falls back to outlined", () => {
    expect(valuePillState({ ...live, slot: "CPT" })).toEqual({
      kind: "live-outlined",
    });
  });

  it("live golf falls back to outlined", () => {
    expect(valuePillState({ ...live, sport: "golf", slot: "G" })).toEqual({
      kind: "live-outlined",
    });
  });
});

describe("slotChip", () => {
  it.each([
    ["PG", "blue"],
    ["SG", "blue"],
    ["G", "blue"],
    ["SF", "orange"],
    ["PF", "orange"],
    ["F", "orange"],
    ["C", "lime"],
    ["UTIL", "slate"],
  ])("nba %s is %s", (slot, hue) => {
    expect(slotChip("nba", slot)).toEqual({
      label: slot,
      hue,
      captain: false,
    });
  });

  it.each([
    ["QB", "blue"],
    ["RB", "orange"],
    ["WR", "pink"],
    ["TE", "lime"],
    ["FLEX", "slate"],
    ["DST", "purple"],
  ])("nfl %s is %s", (slot, hue) => {
    expect(slotChip("nfl", slot)).toEqual({
      label: slot,
      hue,
      captain: false,
    });
  });

  it("nfl S-FLEX is labelled SFLX", () => {
    expect(slotChip("nfl", "S-FLEX")).toEqual({
      label: "SFLX",
      hue: "slate",
      captain: false,
    });
  });

  it("cfb shares the NFL slots", () => {
    expect(slotChip("cfb", "QB")).toMatchObject({ label: "QB", hue: "blue" });
    expect(slotChip("cfb", "WR")).toMatchObject({ label: "WR", hue: "pink" });
    expect(slotChip("cfb", "S-FLEX")).toEqual({
      label: "SFLX",
      hue: "slate",
      captain: false,
    });
  });

  it("matches the sport case-insensitively and trims and upper-cases the slot", () => {
    expect(slotChip("NBA", " pg ")).toEqual({
      label: "PG",
      hue: "blue",
      captain: false,
    });
  });

  it("trims the sport", () => {
    expect(slotChip(" NBA ", "PG")).toMatchObject({ hue: "blue" });
    expect(slotChip(" golf ", "G")).toMatchObject({ hue: "none" });
  });

  it("CPT is the captain in any sport", () => {
    const captain = { label: "CPT", hue: "none", captain: true };
    expect(slotChip("nba", "CPT")).toEqual(captain);
    expect(slotChip("nfl", " cpt ")).toEqual(captain);
  });

  it("golf and unknown sports have no hue", () => {
    expect(slotChip("golf", "G")).toEqual({
      label: "G",
      hue: "none",
      captain: false,
    });
    expect(slotChip("curling", "QB")).toMatchObject({ hue: "none" });
  });

  it("every known slot label fits the chip in 4 characters", () => {
    const slots = [
      ...["PG", "SG", "G", "SF", "PF", "F", "C", "UTIL"].map(
        (slot) => ["nba", slot] as const,
      ),
      ...["QB", "RB", "WR", "TE", "FLEX", "S-FLEX", "DST", "CPT"].flatMap(
        (slot) => [["nfl", slot] as const, ["cfb", slot] as const],
      ),
    ];
    for (const [sport, slot] of slots) {
      expect(slotChip(sport, slot).label.length).toBeLessThanOrEqual(4);
    }
  });
});
