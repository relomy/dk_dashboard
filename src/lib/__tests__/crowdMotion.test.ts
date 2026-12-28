import { describe, expect, it } from "vitest";
import { layoutCrowd, type CrowdLayout } from "../crowdLayout";
import { between } from "../crowdMotion";

const CASH = 100;
const bulk = Array.from({ length: 60 }, (_, i) => 70 + i);
const FRAMES = [0, 0.02, 0.1, 0.25, 0.4, 0.6, 0.8, 0.98];
const WIDE = { low: 70, high: 290 };
const CLOSE = { low: 70, high: 135 };

function laid(
  zoom: { low: number; high: number } | null,
  {
    scores = [...bulk, 280],
    cashLine = CASH,
    together = true,
  }: {
    scores?: number[];
    cashLine?: number | null;
    together?: boolean;
  } = {},
): CrowdLayout {
  return layoutCrowd({
    entries: scores.map((score) => ({
      key: `${score}`,
      score,
      vip: score === 99 ? 0 : null,
    })),
    cashLine,
    level: false,
    floor: null,
    width: 358,
    zoom,
    together,
    maxPitch: 9,
    maxHeight: 142,
  });
}

/** The entries drawn on the other side of the line from the one their score is on. */
function crossed({ dots, pins, lineX }: CrowdLayout) {
  const wrong = dots
    .filter((dot) => dot.x > (lineX ?? NaN) !== (dot.score ?? 0) >= CASH)
    .map((dot) => dot.key);
  // The VIP scores 99, under the line.
  if (pins.some((pin) => pin.dotX > (lineX ?? NaN))) wrong.push("pin");
  return wrong;
}

const expectNoneCrossed = (from: CrowdLayout, to: CrowdLayout) => {
  for (const done of FRAMES)
    expect(crossed(between(from, to, done))).toEqual([]);
};

describe("a crowd on the move", () => {
  const full = laid(null);
  const zoomed = laid(CLOSE);

  it("keeps every dot on its side of the line, zooming in and out", () => {
    expect(full.lineX).not.toBe(zoomed.lineX);
    expectNoneCrossed(zoomed, full);
    expectNoneCrossed(full, zoomed);
  });

  it("keeps them there when a switch is interrupted", () => {
    for (const done of FRAMES)
      expectNoneCrossed(between(zoomed, full, done), zoomed);
  });

  it("keeps them there through a refresh of the full range", () => {
    // A new top score moves the line, with no zoom in either layout.
    const refreshed = laid(null, { scores: [...bulk, 420] });

    expectNoneCrossed(full, refreshed);
  });

  it.each([99, 100, 101])(
    "brings a new entry at %s in on its side",
    (score) => {
      const without = [...bulk.filter((s) => s !== score), 280];
      const before = laid(CLOSE, { scores: without });
      const after = laid(null, { scores: [...without, score] });

      expectNoneCrossed(before, after);
      expectNoneCrossed(
        laid(null, { scores: without }),
        laid(CLOSE, { scores: [...without, score] }),
      );
    },
  );

  it("does not travel to a line that has only just appeared", () => {
    const without = laid(null, { cashLine: null, together: false });

    expectNoneCrossed(without, zoomed);
  });

  it("still sets dots off one after another where no zoom is held", () => {
    const from = laid(null, { together: false });
    const to = laid(WIDE, { together: false });
    const { dots } = between(from, to, 0.3);
    const travelled = (i: number) =>
      (dots[i].x - from.dots[i].x) / (to.dots[i].x - from.dots[i].x);
    const [first, last] = dots
      .map((_, i) => i)
      .filter((i) => to.dots[i].x !== from.dots[i].x && i < 40)
      .filter((_, i, moving) => i === 0 || i === moving.length - 1);

    expect(travelled(first)).toBeGreaterThan(travelled(last));
  });
});
