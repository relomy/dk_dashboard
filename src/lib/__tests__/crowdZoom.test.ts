import { describe, expect, it } from "vitest";
import { holdZoom, type ZoomInput } from "../crowdZoom";
import { layoutCrowd, scoreAt } from "../crowdLayout";

const CASH = 100;

/** A field of `bulk` scores spread over 70–130, plus `high` ones. */
function field(high: number[], bulk = 60): ZoomInput {
  const scores = [
    ...high,
    ...Array.from({ length: bulk }, (_, i) => 70 + (60 * i) / (bulk - 1)),
  ];
  return {
    entries: scores.map((score, i) => ({
      // A high score keeps its key when the others change, as an entry does.
      key: i < high.length ? `high-${i}` : `bulk-${i - high.length}`,
      score,
      vip: null,
    })),
    cashLine: CASH,
    level: null,
    cut: null,
  };
}

const pick = (score: number | null, id = "a") => ({ id, score });
const zoomOf = (input: ZoomInput, score: number | null = 90) =>
  holdZoom(input, pick(score), null);

describe("when the crowd zooms", () => {
  it("leaves out a few high scores that squash the rest", () => {
    const zoom = zoomOf(field([300, 280]));

    expect(zoom.out.size).toBe(2);
    expect(zoom.range?.low).toBe(70);
    expect(zoom.range?.high).toBeGreaterThanOrEqual(130);
    expect(zoom.range?.high).toBeLessThan(280);
  });

  it.each([
    { name: "an evenly spread field", input: field([]) },
    { name: "a small field", input: field([300], 6) },
    {
      name: "more than a tenth far above",
      input: field([300, 299, 298, 297, 296, 295, 294, 293]),
    },
    { name: "a gain under one and a half times", input: field([150]) },
    { name: "no cash line", input: { ...field([300]), cashLine: null } },
    { name: "before the start", input: { ...field([300]), level: {} } },
  ])("shows the full range for $name", ({ input }) => {
    expect(zoomOf(input).range).toBeNull();
  });

  it("keeps the selected score in range", () => {
    expect(zoomOf(field([300, 160]), 160).range?.high).toBeGreaterThanOrEqual(
      160,
    );
    expect(zoomOf(field([300, 280]), 280).range).toBeNull();
  });

  it("keeps the cash line in range when everyone left is below it", () => {
    const input = { ...field([400, 390]), cashLine: 200 };

    expect(zoomOf(input).range?.high).toBeGreaterThanOrEqual(200);
  });
});

describe("the zoom through refreshes", () => {
  const held = zoomOf(field([300, 280]));

  it("holds its range while everything in it stays in", () => {
    const refreshed = field([310, 281]);

    expect(holdZoom(refreshed, pick(91), held)).toBe(held);
  });

  it("fits again when an entry in range would leave it", () => {
    const refreshed = field([300, 280, 150]);
    const next = holdZoom(refreshed, pick(90), held);

    expect(next.range?.high).toBeGreaterThanOrEqual(150);
    expect(next.out.size).toBe(2);
  });

  it("gives up once the rule clearly flips", () => {
    const zoom = holdZoom(field([150]), pick(130), held);

    expect(zoom.range).toBeNull();
  });

  it("does not start zooming for a gain barely over the limit", () => {
    // 1.54 times wider: enough to open zoomed, not to change a crowd already on screen.
    const input = field([170]);
    const full = zoomOf(field([]), 130);

    expect(zoomOf(input, 130).range).not.toBeNull();
    expect(holdZoom(input, pick(130), full).range).toBeNull();
  });

  it("keeps a zoom the gain alone would no longer open", () => {
    // 1.4 times wider: under the 1.5 that opens one, over the 1.35 that keeps it.
    const input = field([160]);

    expect(zoomOf(input, 130).range).toBeNull();
    expect(holdZoom(input, pick(130), held)).toBe(held);
  });

  it("keeps a zoom a little over a tenth of the field out", () => {
    const high = Array.from({ length: 11 }, (_, i) => 300 - i);
    const tenth = zoomOf(field(high.slice(0, 10), 90));

    expect(zoomOf(field(high, 89)).range).toBeNull();
    expect(holdZoom(field(high, 89), pick(90), tenth).out.size).toBe(11);
  });

  it("opens like a new crowd once there is a line to judge by", () => {
    const input = field([170]);
    const waiting = holdZoom({ ...input, level: {} }, pick(130), null);

    expect(holdZoom({ ...input, level: {} }, pick(130), waiting)).toBe(waiting);
    expect(holdZoom(input, pick(130), waiting).out.size).toBe(1);
  });

  it("drops the zoom for a selection too far up, and takes it back after", () => {
    const up = holdZoom(field([300, 280]), pick(280, "b"), held);
    expect(up.range).toBeNull();

    const down = holdZoom(field([300, 280]), pick(90), up);
    expect(down.out.size).toBe(2);
  });
});

describe("the zoom through a change of selection", () => {
  // A line at the top of the rest leaves only the one high score to cut.
  const lineAtTop = (high: number) => ({ ...field([high]), cashLine: 130 });
  // 1.55 times wider: enough to open zoomed, not to return to after the full range.
  const between = lineAtTop(171);
  // 1.4 times wider: only enough to keep a zoom already on screen.
  const kept = lineAtTop(160);

  it("does not zoom a full crowd for another selection with no more reason to", () => {
    const full = zoomOf(lineAtTop(130));
    const refreshed = holdZoom(between, pick(90), full);
    expect(refreshed.range).toBeNull();

    const other = holdZoom(between, pick(91, "b"), refreshed);

    expect(other.range).toBeNull();
    expect(holdZoom(between, pick(90), other).range).toBeNull();
  });

  it("opens zoomed once the selection in the way is left", () => {
    const up = zoomOf(between, 171);
    expect(up.range).toBeNull();

    expect(holdZoom(between, pick(90, "b"), up).range).not.toBeNull();
  });

  it("brings back a kept zoom that a high selection had dropped", () => {
    const held = zoomOf(field([300]));
    const looser = holdZoom(kept, pick(90), held);
    expect(looser).toBe(held);

    const up = holdZoom(kept, pick(160, "b"), looser);
    expect(up.range).toBeNull();
    const still = holdZoom(kept, pick(160, "b"), up);
    expect(still).toBe(up);

    expect(holdZoom(kept, pick(90), still).range).not.toBeNull();
  });

  it("keeps a zoom that only the looser limit holds, raised or not", () => {
    // The selection at 131 sets the range's top, and the gain has fallen under the opening limit.
    const raised = holdZoom(field([160]), pick(131), zoomOf(field([300]), 131));
    expect(raised).toMatchObject({ raised: true });

    const other = holdZoom(field([160]), pick(90, "b"), raised);

    expect(other.range).not.toBeNull();
  });

  it("notes on a refresh whether the selection still keeps the range full", () => {
    const up = holdZoom(kept, pick(160, "b"), zoomOf(field([300])));
    expect(up).toMatchObject({ range: null, raised: true });

    // Nothing left to gain whoever is selected.
    const flat = holdZoom(lineAtTop(140), pick(140, "b"), up);
    expect(flat).toMatchObject({ range: null, raised: false });
    // So leaving it now is judged as a flip back, not by the limit the zoom was held at.
    expect(holdZoom(kept, pick(90), flat).range).toBeNull();

    const again = holdZoom(lineAtTop(200), pick(200, "b"), flat);
    expect(again).toMatchObject({ range: null, raised: true });
  });

  it("zooms closer after leaving a high selection", () => {
    const input = field([385, 380, 260]);
    const up = zoomOf(input, 260);
    expect(up.raised).toBe(true);
    expect(up.range?.high).toBeGreaterThanOrEqual(260);

    const down = holdZoom(input, pick(90, "b"), up);

    expect(down.range?.high).toBeLessThan(260);
    expect(down.out.size).toBe(3);
  });
});

describe("the zoom through a refresh with nothing to judge", () => {
  it.each([
    { name: "no cash line", blank: { cashLine: null } },
    { name: "a return to before the start", blank: { level: {} } },
  ])("keeps what it holds through $name", ({ blank }) => {
    const input = field([160]);
    const held = holdZoom(input, pick(90), zoomOf(field([300])));

    const without = holdZoom({ ...input, ...blank }, pick(90), held);

    expect(without).toBe(held);
    expect(holdZoom(input, pick(90), without).range).not.toBeNull();
  });
});

describe("the zoomed layout", () => {
  const input = field([300, 280]);
  const zoom = zoomOf(input).range;
  const layout = layoutCrowd({
    entries: input.entries.map(({ key, score }) => ({ key, score, vip: null })),
    cashLine: CASH,
    level: false,
    floor: null,
    width: 358,
    zoom,
    maxPitch: 9,
    maxHeight: 142,
  });
  const lineX = layout.lineX ?? NaN;

  it("keeps each side of the line and puts the left out past the edge", () => {
    for (const dot of layout.dots)
      expect(dot.x > lineX).toBe((dot.score ?? 0) >= CASH);
    expect(
      layout.dots.filter((dot) => dot.x > layout.width).map((d) => d.score),
    ).toEqual([300, 280]);
  });

  it("reads scores up to the range's top, on the line's own side", () => {
    expect(scoreAt(layout, layout.width, CASH)).toBe(
      Math.round((zoom?.high ?? NaN) * 100) / 100,
    );
    expect(scoreAt(layout, lineX - 0.1, CASH)).toBeLessThan(CASH);
    expect(scoreAt(layout, lineX, CASH)).toBeGreaterThanOrEqual(CASH);
  });
});
