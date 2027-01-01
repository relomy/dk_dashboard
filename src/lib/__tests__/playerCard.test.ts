import { describe, expect, it } from "vitest";
import { slotChip } from "../liveModel";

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
    ["K", "teal"],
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
