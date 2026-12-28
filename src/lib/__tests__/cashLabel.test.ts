import { describe, expect, it } from "vitest";
import { cashLineMoves, replayChart } from "../replayChart";
import { replay, vip } from "./replayTestKit";

// The label is 64 wide and ends at its spot.
describe("the cash line label's spots", () => {
  // The margin grows through the slate, so the lines are furthest above the label late on.
  const spots = (width: number) => {
    const { xs, cashLineX, cashLineAwayX } = replayChart(replay(), width, 200);
    return { xs, home: cashLineX, away: cashLineAwayX };
  };

  it("has a second spot that stays off home and inside the chart", () => {
    const { home, away } = spots(450);
    expect(home).toBe(200);
    expect(away).toBe(100);
  });

  it("has no second spot on a narrow chart", () => {
    expect(spots(130).away).toBeUndefined();
  });

  it("takes the second spot by the same rule as home", () => {
    // Level until the last step, so every stretch before it is equally roomy and the first wins.
    const data = replay({ vips: [vip({ points: [0, 10, 10, 11, 12, 90] })] });
    const { cashLineX, cashLineAwayX } = replayChart(data, 450, 200);
    expect([cashLineX, cashLineAwayX]).toEqual([450, 100]);
  });
});

// Home ends at 300, so the label runs from 236 to 300.
describe("cashLineMoves", () => {
  it.each([
    ["stays home with the cursor clear", 100, false],
    ["moves with the cursor right against it", 301, true],
    ["moves with the cursor on it", 270, true],
    ["moves with the cursor at its left edge", 235, true],
  ])("%s", (_, cursor, moved) => {
    expect(cashLineMoves(300, cursor, false)).toBe(moved);
  });

  it("holds its place while the cursor wavers by a pixel or two", () => {
    let moved = false;
    for (const cursor of [303, 302, 304, 302]) {
      moved = cashLineMoves(300, cursor, moved);
      expect(moved).toBe(false);
    }
    moved = cashLineMoves(300, 301, moved);
    for (const cursor of [303, 301, 304, 305]) {
      moved = cashLineMoves(300, cursor, moved);
      expect(moved).toBe(true);
    }
    expect(cashLineMoves(300, 306, moved)).toBe(false);
  });
});
