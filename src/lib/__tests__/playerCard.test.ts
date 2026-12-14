import { describe, expect, it } from "vitest";
import { positionHue, valuePillState } from "../liveModel";

const live = {
  sport: "nba",
  slot: "PG",
  gameStatus: "In Progress",
  value: 3,
  projection: 50,
  salary: 10000,
};

describe("valuePillState", () => {
  it("final uses the actual value's tier", () => {
    expect(
      valuePillState({ ...live, gameStatus: "Final", value: 8.2 }),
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

  it("pre-game is hidden", () => {
    expect(valuePillState({ ...live, gameStatus: "LAL@BOS" })).toEqual({
      kind: "hidden",
    });
  });

  it("a Showdown Captain falls back to outlined", () => {
    expect(valuePillState({ ...live, slot: "CPT" })).toEqual({
      kind: "live-outlined",
    });
  });

  it("golf falls back to outlined", () => {
    expect(valuePillState({ ...live, sport: "golf", slot: "G" })).toEqual({
      kind: "live-outlined",
    });
  });
});

describe("positionHue", () => {
  it("maps position families per sport", () => {
    expect(positionHue("nba", "PG")).toBe("blue");
    expect(positionHue("nba", "PF")).toBe("orange");
    expect(positionHue("nba", "C")).toBe("lime");
    expect(positionHue("nba", "UTIL")).toBe("slate");
    expect(positionHue("nfl", "QB")).toBe("blue");
    expect(positionHue("nfl", "WR")).toBe("pink");
    expect(positionHue("nfl", "DST")).toBe("purple");
    expect(positionHue("golf", "G")).toBe("none");
  });
});
