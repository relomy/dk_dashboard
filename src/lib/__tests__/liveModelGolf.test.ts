import { describe, expect, it } from "vitest";
import { golfSnapshot, modelOf, type Golfer } from "./liveModelTestKit";

// The golf "behind" badge rule, read off the model's Live golf summary: DataGolf's lag shows from 15
// minutes, and only while a listed golfer is mid-round (`thru` is a hole count).

function golfModel(golfers: Golfer[] | null, lagMinutes: number) {
  return modelOf(golfSnapshot(golfers, lagMinutes), "golf").liveGolf;
}

describe("Live golf behind badge", () => {
  it("shows nothing at 14 minutes and the lag from 15", () => {
    expect(golfModel([{ thru: "9" }], 14)?.behindMinutes).toBeNull();
    expect(golfModel([{ thru: "9" }], 15)?.behindMinutes).toBe(15);
  });

  it("shows the lag, on the table and the Projected cut card, while a golfer is mid-round", () => {
    const summary = golfModel([{ thru: "9" }, { thru: "F" }], 720);

    expect(summary?.behindMinutes).toBe(720);
    expect(summary?.projectedCut?.behindMinutes).toBe(720);
  });

  it.each<[string, Golfer[]]>([
    ["finished", [{ thru: "F" }]],
    ["teeing off later", [{ tee_time: "1:45" }]],
    ["withdrawn", [{ position: "WD" }]],
    [
      "finished, teeing off later or withdrawn",
      [{ thru: "F" }, { tee_time: "1:45" }, { position: "WD" }],
    ],
  ])("hides the badge on both when every golfer is %s", (_name, golfers) => {
    const summary = golfModel(golfers, 720);

    expect(summary?.behindMinutes).toBeNull();
    expect(summary?.projectedCut?.behindMinutes).toBeNull();
  });

  it("shows no badge with no Live golf at all", () => {
    expect(golfModel(null, 720)?.behindMinutes).toBeNull();
  });
});
