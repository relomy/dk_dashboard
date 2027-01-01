import { describe, expect, it } from "vitest";
import showdownGolden from "../../../contract/goldens/nba_showdown.json";
import { lineupView } from "../lineupRows";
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

describe("Showdown golden train", () => {
  it("shows the Captain's slot, 1.5x points and own salary", () => {
    const { trains } = modelOf(structuredClone(showdownGolden), "nbashowdown");
    if (trains.availability !== "available") throw new Error("No trains");
    const captain = trains.data.rows[0]?.players[0];
    if (!captain) throw new Error("No Captain");
    const view = lineupView([captain], {
      sport: "nbashowdown",
      golf: false,
      contestState: "live",
    });

    expect(view).toMatchObject({
      groups: [{ rows: [{ captain: true, points: "57.00" }] }],
    });
    expect(captain).toMatchObject({ slot: "CPT", salary: 13800 });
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
