import { describe, expect, it } from "vitest";
import showdownGolden from "../../../contract/goldens/nba_showdown.json";
import type { LiveLineupPlayer } from "../liveModelTypes";
import { LOCKED_SLOT_DETAIL, projectLineup } from "../livePlayers";
import { modelOf } from "./liveModelTestKit";

describe("Showdown projected total", () => {
  it("counts the Captain's projection at 1.5×", () => {
    const model = modelOf(structuredClone(showdownGolden), "nbashowdown");
    const vip = model.vips.find((entry) => entry.name === "captain_wemby");

    expect(vip?.projectedPoints).toBe(224.75);
  });
});

describe("projectLineup Captain slot", () => {
  const player = (slot: string): LiveLineupPlayer => ({
    ...LOCKED_SLOT_DETAIL,
    key: slot,
    slot,
    name: "Player",
    locked: false,
    gameStatus: "in-progress",
    points: 10,
    projection: 20,
  });

  it.each(["CPT", "cpt", " CPT "])(
    "counts the slot %j at 1.5×, as the card does",
    (slot) => {
      expect(projectLineup([player(slot)])).toBe(30);
    },
  );

  it("leaves other slots at 1×", () => {
    expect(projectLineup([player("UTIL")])).toBe(20);
  });
});
