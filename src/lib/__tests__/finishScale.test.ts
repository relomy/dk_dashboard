import { describe, expect, it } from "vitest";
import { breakPoints, lineScale } from "../finish";

describe("when the scale breaks", () => {
  it("breaks when every row shown is far past the line and close together", () => {
    expect(breakPoints([40, 44, 45, 47, 50], true)).toBe(38);
  });

  it("stays linear for a close finish with every row on one side", () => {
    expect(breakPoints([0.4, 1.1, 2.6, 3], true)).toBeNull();
    expect(breakPoints([9.9, 10.5, 11], true)).toBeNull();
  });

  it("stays linear with rows on both sides of the line", () => {
    expect(breakPoints([40, 44, 45], false)).toBeNull();
  });

  it("stays linear for a runaway leader far ahead of the user", () => {
    expect(breakPoints([25, 27, 31, 120], true)).toBeNull();
  });

  it("stays linear for a golf-like spread", () => {
    expect(breakPoints([12, 14, 20, 30, 45], true)).toBeNull();
  });

  // The first part must stand for more than 30% of the largest distance, 100 here.
  it("breaks just above the share its first part needs, and not below it", () => {
    expect(breakPoints([40, 100], true)).toBe(31);
    expect(breakPoints([39, 100], true)).toBeNull();
  });

  it("stays linear at exactly 30%", () => {
    // The first part stands for 30 of 100.
    expect(breakPoints([39.2, 100], true)).toBeNull();
  });

  it("has nothing to break with no rows", () => {
    expect(breakPoints([], true)).toBeNull();
  });
});

describe("line lengths", () => {
  it("draws equal distances equally on both sides, fitting the tighter one", () => {
    const scale = lineScale(
      { span: 400, distances: [5, 10] },
      { span: 100, distances: [10] },
      12,
    );
    expect(scale.broken).toBeNull();
    expect(scale.length(10)).toBe(100);
    expect(scale.length(5)).toBe(50);
    expect(scale.length(0)).toBe(0);
  });

  it("gives a broken scale a first part, a gap and the rest for what differs", () => {
    const scale = lineScale(
      { span: 400, distances: [40, 50] },
      { span: 300, distances: [] },
      12,
    );
    expect(scale.broken).toEqual({ points: 38, first: 100, gap: 12 });
    expect(scale.length(38)).toBe(112);
    expect(scale.length(50)).toBe(400);
  });

  it("breaks below the line too", () => {
    const scale = lineScale(
      { span: 400, distances: [] },
      { span: 200, distances: [40, 50] },
      9,
    );
    expect(scale.broken?.first).toBe(50);
    expect(scale.length(50)).toBe(200);
  });
});
