import { describe, expect, it } from "vitest";
import { payoutsVary, pictureRows, standingOf } from "../finish";
import { finished } from "./finishTestKit";

describe("the user's standing", () => {
  it("counts other people above, level with and below the best entry", () => {
    // Ranks 1, T2 ×3 (two of them the user's), 5 (the user's), 6.
    const contest = finished([9, 8, 8, 8, 5, 4], 3, [1, 2, 4]);
    const standing = standingOf(contest, "me");

    expect(standing?.mine.map((one) => one.rankLabel)).toEqual([
      "T2",
      "T2",
      "5",
    ]);
    expect(standing).toMatchObject({ beat: 1, tied: 1, behind: 1 });
    expect(standing?.mine.map((one) => one.margin)).toEqual([0, 0, -3]);
    expect(standing?.payoutCents).toBeNull();
  });

  it("adds up the payouts of several entries", () => {
    expect(standingOf(finished([9, 8, 7], 2, [0, 1]), "me")?.payoutCents).toBe(
      999 + 998,
    );
  });

  it("is null without an entry", () => {
    expect(standingOf(finished([9, 8], 1), "me")).toBeNull();
  });

  it("has no margin or side when paid places are unknown", () => {
    const [best] = standingOf(finished([9, 8], null, [0]), "me")!.mine;
    expect(best).toMatchObject({ cashed: null, margin: null });
  });
});

describe("whether payouts differ", () => {
  it("is true when paid ranks win different amounts", () => {
    expect(payoutsVary(finished([9, 8, 7], 2))).toBe(true);
  });

  it("ignores the split of a tie on the line", () => {
    const contest = finished([9, 8, 7, 7, 6], 3);
    contest.entries.forEach((entry, index) => {
      entry.payoutCents = [2000, 2000, 1000, 1000, 0][index]!;
    });
    expect(payoutsVary(contest)).toBe(false);
  });

  it("compares tied payouts when fewer than two paid entries stand alone", () => {
    expect(payoutsVary(finished([9, 9, 8, 8], 4))).toBe(true);
    expect(payoutsVary(finished([9, 8, 8, 8], 4))).toBe(true);
  });
});

describe("the picture's rows", () => {
  const names = (rows: ReturnType<typeof pictureRows>) =>
    rows.map((row) => row.name ?? `${row.size}${row.others ? " others" : ""}`);

  it("folds a tie of five, not one of four", () => {
    const contest = finished([9, 8, 8, 8, 8, 8, 7, 7, 7, 7], 3);
    const rows = pictureRows(contest, "me");

    expect(names(rows)).toEqual([
      "player0",
      "5",
      "player6",
      "player7",
      "player8",
      "player9",
    ]);
    expect(rows[1]).toMatchObject({ before: 1, size: 5, rankLabel: "T2" });
  });

  it("gives the user's and the picked entries rows of their own in a folded tie", () => {
    const contest = finished([8, 8, 8, 8, 8, 8, 8], 3, [4]);
    const rows = pictureRows(contest, "me", 6);

    expect(names(rows)).toEqual(["me (5/9)", "player6", "5 others"]);
    expect(rows[0]).toMatchObject({ mine: true, best: true, before: 0 });
    expect(rows[2]?.indexes).toEqual([0, 1, 2, 3, 5]);
  });

  it("does not fold a single entry left over", () => {
    const contest = finished([8, 8, 8, 8, 8], 3, [0, 1, 2, 3]);
    expect(pictureRows(contest, "me")).toHaveLength(5);
  });

  it("marks only the best of the user's entries as best", () => {
    const rows = pictureRows(finished([9, 8, 7], 2, [1, 2]), "me");
    expect(rows.map((row) => [row.mine, row.best])).toEqual([
      [false, false],
      [true, true],
      [true, false],
    ]);
  });
});
