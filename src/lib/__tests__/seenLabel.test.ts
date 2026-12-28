import { describe, expect, it } from "vitest";
import { seenLabelSide } from "../replayChart";

// The label is about 92 wide and sits 6 from its rule, on a chart 360 wide.
describe("seenLabelSide", () => {
  it.each([
    ["after the rule in mid-chart", 180, 360, "after"],
    [
      "before it near the right edge, with the cursor at now",
      340,
      360,
      "before",
    ],
    ["after it near the left edge, with the cursor at now", 20, 360, "after"],
    ["before it when the cursor is on the after side", 180, 220, "before"],
    ["after it when the cursor is on the before side", 180, 130, "after"],
    ["nowhere near the left edge with the cursor on it", 20, 60, null],
    ["nowhere near the right edge with the cursor on it", 340, 300, null],
  ])("puts the label %s", (_, x, cursor, side) => {
    expect(seenLabelSide(x, cursor, 360, null)).toBe(side);
  });

  it("holds its place while the cursor wavers by a pixel or two", () => {
    // The after side runs from 186 to 278.
    let side = seenLabelSide(180, 280, 360, "after");
    for (const cursor of [282, 281, 283, 281]) {
      expect(side).toBe("after");
      side = seenLabelSide(180, cursor, 360, side);
    }
    // A hidden label waits for a little room, then comes back at once.
    expect(seenLabelSide(20, 120, 360, null)).toBeNull();
    expect(seenLabelSide(20, 124, 360, null)).toBe("after");
    expect(seenLabelSide(20, 120, 360, "after")).toBe("after");
  });
});
