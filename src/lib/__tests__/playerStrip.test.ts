import { describe, expect, it } from "vitest";
import { sliceAt, sliceSpans, solidGroups, type Slice } from "../playerStrip";

const slice = (own: number, holding: Slice["holding"] = "none"): Slice => ({
  key: `${own}-${Math.random()}`,
  name: "sample",
  own,
  points: null,
  fill: null,
  holding,
  vips: 0,
});

describe("strip layout", () => {
  it("shares the width by ownership, with room between the groups", () => {
    const spans = sliceSpans([slice(75, "every"), slice(25)], 105);

    expect(spans).toEqual([
      { left: 0, width: 75 },
      { left: 80, width: 25 },
    ]);
  });

  it("never lets a thin slice vanish, and fits the rest around it", () => {
    const spans = sliceSpans([slice(99.9), slice(0.1)], 100);

    expect(spans).toEqual([
      { left: 0, width: 97 },
      { left: 97, width: 3 },
    ]);
  });

  it("keeps a large pool inside the strip with every slice reachable", () => {
    const slices = Array.from({ length: 150 }, (_, index) =>
      slice(index === 0 ? 90 : 0.5),
    );
    const spans = sliceSpans(slices, 288);
    const last = spans.at(-1);

    expect((last?.left ?? 0) + (last?.width ?? 0)).toBeCloseTo(288);
    spans.forEach(({ left, width }, index) => {
      expect(width).toBeGreaterThanOrEqual(1);
      expect(sliceAt(spans, left + width / 2)).toBe(index);
    });
  });

  it("takes the nearest slice for a point between or beyond them", () => {
    const spans = sliceSpans([slice(75, "every"), slice(25)], 105);

    expect(sliceAt(spans, 76)).toBe(0);
    expect(sliceAt(spans, 79)).toBe(1);
    expect(sliceAt(spans, -10)).toBe(0);
    expect(sliceAt(spans, 500)).toBe(1);
  });

  it("draws a group of thin slices as one shape, and leaves the others lined", () => {
    const slices = [
      slice(60, "some"),
      slice(40, "some"),
      ...Array.from({ length: 90 }, () => slice(0.5)),
    ];

    expect(solidGroups(slices, sliceSpans(slices, 328))).toEqual(
      new Set(["none"]),
    );
  });
});
