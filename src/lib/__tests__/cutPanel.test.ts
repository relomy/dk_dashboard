import { describe, expect, it } from "vitest";
import { cutLayout } from "../cutLayout";
import { cutPanel, wholeChance } from "../cutPanel";
import type { LivePoolPlayer, LiveProjectedCut } from "../liveModelTypes";

function golfer(
  name: string,
  ownershipPct: number | null,
  scoreToPar: number | null | undefined,
  position = "T1",
): LivePoolPlayer {
  return {
    key: name,
    name,
    ownershipPct,
    liveGolf: scoreToPar === undefined ? null : { scoreToPar, position },
  } as LivePoolPlayer;
}

const cut: LiveProjectedCut = {
  likeliest: { scoreToPar: -3, pct: 47 },
  distribution: [
    { scoreToPar: -4, pct: 24 },
    { scoreToPar: -3, pct: 47 },
    { scoreToPar: -2, pct: 29 },
  ],
  behindMinutes: null,
};

const piles = (pool: LivePoolPlayer[]) =>
  cutPanel(cut, pool).columns.map((column) => [
    column.scoreToPar,
    column.dots.map((dot) => dot.name),
  ]);

describe("cutPanel", () => {
  it("counts golfers inside the likeliest score, those exactly on it included", () => {
    const view = cutPanel(cut, [
      golfer("Better", 10, -5),
      golfer("On it", 20, -3),
      golfer("Outside", 30, -2),
    ]);

    expect(view.headline).toBe("−3");
    expect(view.chance).toBe("47%");
    expect(view.count).toEqual({ inside: 2, owned: 3 });
  });

  it("has a column for every score from the lowest to the highest, most owned first in each", () => {
    expect(
      piles([
        golfer("Less", 5, -6),
        golfer("More", 50, -6),
        golfer("Over", 12, 1),
      ]),
    ).toEqual([
      [-6, ["More", "Less"]],
      [-5, []],
      [-4, []],
      [-3, []],
      [-2, []],
      [-1, []],
      [0, []],
      [1, ["Over"]],
    ]);
  });

  it("puts even par on its own column, and leaves out a golfer with no score", () => {
    const view = cutPanel(cut, [
      golfer("Even", 10, 0),
      golfer("No score", 20, null),
      golfer("No live golf", 30, undefined),
    ]);

    expect(view.columns.at(-1)).toMatchObject({ scoreToPar: 0 });
    expect(view.columns.flatMap((column) => column.dots)).toHaveLength(1);
    expect(view.count).toEqual({ inside: 0, owned: 1 });
    expect(view.description).not.toContain("withdrawn");
  });

  it("leaves a withdrawn golfer out of the dots and counts, and says so", () => {
    const view = cutPanel(cut, [
      golfer("Playing", 10, -4),
      golfer("Gone", 40, -6, "WD"),
    ]);

    expect(view.count).toEqual({ inside: 1, owned: 1 });
    expect(view.columns[0]).toMatchObject({ scoreToPar: -4 });
    expect(view.description).toContain("1 withdrawn golfer left out.");
  });

  it("draws no golfer who is not owned or whose ownership the feed lacks", () => {
    const view = cutPanel(cut, [
      golfer("Unowned", 0, -4),
      golfer("Unknown", null, -4),
    ]);

    expect(view.count).toBeNull();
    expect(view.most).toBe(0);
    expect(view.columns.map((column) => column.pct)).toEqual([24, 47, 29]);
  });

  it("gives a dot more of the ownership colour the more owned it is", () => {
    const [, , column] = cutPanel(cut, [
      golfer("Top", 64, -2),
      golfer("Quarter", 16, -2),
    ]).columns;

    expect(column?.dots.map((dot) => dot.strength)).toEqual([100, 59]);
  });

  it("describes the chances exactly and the golfers on each score", () => {
    const view = cutPanel(
      { ...cut, distribution: [{ scoreToPar: -3, pct: 54.82 }] },
      [golfer("A", 10, -3), golfer("B", 20, 1)],
    );

    expect(view.description).toBe(
      "Chance of the cut by score: −3 54.82%. Owned golfers by score: −3 1, +1 1. 1 of 2 inside −3.",
    );
  });
});

describe("wholeChance", () => {
  it.each([
    [0, "0"],
    [0.4, "<1"],
    [0.5, "1"],
    [54.82, "55"],
  ])("reads %s as %s", (pct, text) => {
    expect(wholeChance(pct)).toBe(text);
  });
});

describe("cutLayout", () => {
  it("draws the full dot size with room to spare", () => {
    expect(cutLayout({ columns: 14, most: 3 }, 358, true)).toMatchObject({
      dot: 18,
      gap: 3,
      pile: 96,
      chanceRows: 1,
      percentOn: "likeliest",
      labelEvery: 1,
    });
    expect(cutLayout({ columns: 14, most: 3 }, 780, false)).toMatchObject({
      dot: 24,
      percentOn: "all",
    });
  });

  it.each([
    [true, 168],
    [false, 220],
  ])("shrinks the dots so a tall pile fits (phone %s)", (isPhone, tallest) => {
    const { dot, gap, pile } = cutLayout(
      { columns: 14, most: 40 },
      358,
      isPhone,
    );

    expect(40 * (dot + gap)).toBeCloseTo(tallest);
    expect(pile).toBeCloseTo(tallest + 4);
  });

  it("staggers chances and thins the axis in narrow columns", () => {
    const layout = cutLayout({ columns: 33, most: 4 }, 328, true);

    expect(layout.column).toBeCloseTo(9.94);
    expect(layout.dot).toBeCloseTo(6.94);
    expect(layout).toMatchObject({
      chanceRows: 2,
      percentOn: "none",
      labelEvery: 3,
    });
  });
});
