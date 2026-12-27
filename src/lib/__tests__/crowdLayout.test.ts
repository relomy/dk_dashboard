import { describe, expect, it } from "vitest";
import full from "../../../public/mock/snapshots/live-mock-crowd.json";
import top from "../../../public/mock/snapshots/live-mock-crowd-top500.json";
import { buildCrowd, readout, type CrowdData } from "../crowd";
import {
  layoutCrowd,
  PIN_SIZE,
  scoreAt,
  spreadPins,
  type CrowdLayout,
} from "../crowdLayout";
import { buildLiveModel, type LiveModel } from "../liveModel";
import { asSupportedSnapshot } from "./supportedSnapshot";

function modelOf(raw: unknown): LiveModel {
  const result = buildLiveModel(
    asSupportedSnapshot(structuredClone(raw)),
    "nfl",
  );
  if (result.kind !== "ready") throw new Error("not renderable");
  return result.model;
}

function crowdOf(model: LiveModel): CrowdData {
  const data = buildCrowd(model);
  if (!data) throw new Error("no crowd");
  return data;
}

const layoutOf = (data: CrowdData, width = 358): CrowdLayout =>
  layoutCrowd({
    entries: data.entries,
    cashLine: data.cashLine,
    level: data.level !== null,
    floor: data.cut?.floor ?? null,
    width,
    maxPitch: 9,
    maxHeight: 142,
  });

const spots = (layout: CrowdLayout) =>
  new Set(layout.dots.map((dot) => `${dot.x},${dot.y}`)).size;

describe.each([
  ["a full 500-row field", full, 500],
  // 500 rows and the two VIPs ranked below them.
  ["the top 500 of a larger field", top, 502],
])("layoutCrowd over %s", (_, fixture, total) => {
  const data = crowdOf(modelOf(fixture));
  const line = data.cashLine as number;

  it.each([328, 358, 640])(
    "draws every entry once, on its own side, at %ipx",
    (width) => {
      const layout = layoutOf(data, width);

      expect(layout.dots).toHaveLength(total);
      expect(new Set(layout.dots.map((dot) => dot.key)).size).toBe(total);
      expect(spots(layout)).toBe(total);
      const lineX = layout.lineX as number;
      for (const dot of layout.dots) {
        const cashing = (dot.score as number) >= line;
        expect(dot.cashing).toBe(cashing);
        expect(dot.x > lineX).toBe(cashing);
        expect(dot.x).toBeGreaterThan(0);
        expect(dot.x).toBeLessThan(width);
      }
    },
  );

  it("keeps the pins apart and inside the crowd", () => {
    const { pins } = layoutOf(data, 328);
    const centres = pins.map((pin) => pin.x).sort((a, b) => a - b);

    expect(centres).toHaveLength(3);
    for (const [index, x] of centres.entries()) {
      expect(x).toBeGreaterThanOrEqual(PIN_SIZE / 2);
      expect(x).toBeLessThanOrEqual(328 - PIN_SIZE / 2);
      if (index > 0)
        expect(x - centres[index - 1]).toBeGreaterThanOrEqual(PIN_SIZE);
    }
  });
});

describe("crowd ties and ranks", () => {
  const data = crowdOf(modelOf(full));

  it("holds the whole train's pile and the entries level with the cash line", () => {
    const at = (score: number) =>
      data.entries.filter((entry) => entry.score === score).length;

    expect(at(141.3)).toBe(24);
    expect(at(128.02)).toBe(6);
  });

  it("ranks a score against every entry, and counts those within a point", () => {
    const read = readout(data, 128.02);

    expect(read.rank).toBe("#95");
    expect(read.near).toBe(
      data.entries.filter((e) => Math.abs((e.score as number) - 128.02) <= 1)
        .length,
    );
  });

  it("reads scores on the side of the line they are read from", () => {
    const layout = layoutOf(data);
    const lineX = layout.lineX as number;

    expect(scoreAt(layout, lineX + 1, 128.02)).toBeGreaterThanOrEqual(128.02);
    expect(scoreAt(layout, lineX - 1, 128.02)).toBeLessThan(128.02);
  });

  it("gives a range of ranks below the standings the feed holds", () => {
    const cut = crowdOf(modelOf(top));
    expect(cut.cut).toMatchObject({ shown: 500, field: 4900 });
    expect(cut.sides).toEqual({ above: 1100, below: 3800 });

    expect(readout(cut, 130).rank).toBe("#981 to #1,100");
    expect(readout(cut, 100).rank).toBe("#2,961 or lower");
    expect(readout(cut, 130).near).toBeNull();
  });
});

describe("layoutCrowd without sides", () => {
  const model = modelOf(full);

  it("draws a contest with no cash line as one neutral crowd", () => {
    const data = crowdOf({
      ...model,
      cashLine: { points: null, rank: null },
      vips: model.vips.map((vip) => ({
        ...vip,
        distanceToCash: { points: null, rank: null },
      })),
    });
    const layout = layoutOf(data);

    expect(layout.lineX).toBeNull();
    expect(spots(layout)).toBe(500);
    expect(layout.dots.every((dot) => dot.cashing === null)).toBe(true);
  });

  it("stands every entry level before the start, the VIPs along the top", () => {
    const data = crowdOf({
      ...model,
      contest: { ...model.contest, state: "upcoming" },
    });
    const layout = layoutOf(data);
    const highest = Math.min(...layout.dots.map((dot) => dot.y));

    expect(layout.lineX).toBeNull();
    expect(spots(layout)).toBe(500);
    expect(layout.pins).toHaveLength(3);
    for (const pin of layout.pins)
      expect(pin.dotY).toBeLessThanOrEqual(highest + 9);
  });
});

describe("spreadPins", () => {
  it("leaves clear pins on their dots and centres a cluster on it", () => {
    expect(spreadPins([40, 200], 358)).toEqual([40, 200]);
    expect(spreadPins([100, 100, 100], 358)).toEqual([74, 100, 126]);
  });

  it("keeps a cluster at the edge inside the width", () => {
    expect(spreadPins([356, 350], 358)).toEqual([346, 320]);
  });
});
