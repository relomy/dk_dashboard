import { describe, expect, it } from "vitest";
import {
  frameFor,
  layPicture,
  pageStart,
  pictureHeight,
  pictureRows,
  showRows,
  stageLayout,
  type Frame,
  type Measure,
  type View,
} from "../finish";
import { finished, ladder } from "./finishTestKit";

const PHONE: Frame = { count: 13, stacked: true, headlineRows: 0 };
const DESKTOP: Frame = { count: 24, stacked: false, headlineRows: 10 };
const HOME: View = { kind: "home" };

/** 200 entries one point apart, the first 100 paid. */
function field(mine: number[]) {
  return pictureRows(finished(ladder(300, 200), 100, mine), "me");
}

const indexes = (shown: ReturnType<typeof showRows>) =>
  shown.rows.map((row) => row.indexes[0]);

describe("what the picture opens on", () => {
  it.each([PHONE, DESKTOP])(
    "keeps both the cash line and a close entry in view (stacked: $stacked)",
    (frame) => {
      for (const mine of [96, 103]) {
        const shown = showRows(field([mine]), HOME, frame);
        expect(shown.rows).toHaveLength(frame.count);
        expect(indexes(shown)).toEqual(expect.arrayContaining([99, 100, mine]));
      }
    },
  );

  it.each([
    [10, PHONE],
    [10, DESKTOP],
    [180, PHONE],
    [180, DESKTOP],
  ])("shows an entry far from the line, at %i", (mine, frame) => {
    const shown = showRows(field([mine]), HOME, frame);
    expect(indexes(shown)).toContain(mine);
    expect(indexes(shown)).not.toContain(100);
  });

  it("centres on the cash line without an entry", () => {
    const shown = showRows(field([]), HOME, PHONE);
    expect(indexes(shown)).toEqual(expect.arrayContaining([99, 100]));
    expect(shown.above).toBe(shown.start);
    expect(shown.below).toBe(200 - shown.start - 13);
  });

  it("keeps the best of several entries near the top of a phone", () => {
    const shown = showRows(field([40, 150]), HOME, PHONE);
    expect(indexes(shown)[3]).toBe(40);
  });

  it("moves to a chosen entry and to a page, never past an end", () => {
    const rows = field([10]);
    expect(
      indexes(showRows(rows, { kind: "entry", index: 150 }, PHONE))[6],
    ).toBe(150);
    const end: View = { kind: "page", start: 999, picked: null };
    expect(showRows(rows, end, PHONE)).toMatchObject({
      start: 187,
      below: 0,
    });
    const start: View = { kind: "page", start: -5, picked: null };
    expect(showRows(rows, start, PHONE)).toMatchObject({
      start: 0,
      above: 0,
    });
  });

  it("clears the desktop result of rows below the line", () => {
    // A page that would leave only four rows above the line, where the result sits.
    const view: View = { kind: "page", start: 96, picked: null };
    expect(showRows(field([10]), view, DESKTOP).start).toBe(100);
  });
});

describe("how many rows fit", () => {
  const measure: Measure = {
    stacked: true,
    viewport: 844,
    pictureTop: 300,
    headlineFoot: 400,
    replay: true,
  };

  it("stays between 9 and 19 rows on a phone", () => {
    expect(frameFor({ ...measure, viewport: 400 }, false).count).toBe(9);
    expect(frameFor({ ...measure, viewport: 2000 }, false).count).toBe(19);
  });

  it("gives up rows for a replay control and a break's label", () => {
    const without = frameFor({ ...measure, replay: false }, false).count;
    expect(frameFor(measure, false).count).toBeLessThan(without);
    expect(frameFor(measure, true).count).toBeLessThanOrEqual(
      frameFor(measure, false).count,
    );
  });

  it("fills the window on desktop, with room for the result", () => {
    const desktop = { ...measure, stacked: false, pictureTop: 60 };
    expect(frameFor({ ...desktop, viewport: 500 }, false).count).toBe(
      frameFor({ ...desktop, viewport: 800 }, false).count,
    );
    expect(frameFor(desktop, false).headlineRows).toBe(14);
  });
});

describe("the layout", () => {
  const size = { width: 1200, stacked: false, payouts: false };

  it("grows lines outward from the cash line, then the user's own", () => {
    const rows = field([103]);
    const { lanes } = stageLayout(showRows(rows, HOME, DESKTOP).rows, size);
    const at = (index: number) =>
      lanes.find((lane) => lane.row.indexes[0] === index)!;

    expect(at(99).delay).toBe(150);
    expect(at(90).delay).toBeGreaterThan(at(99).delay);
    expect(at(103)).toMatchObject({ delay: 650, duration: 400, height: 48 });
    for (const lane of lanes) {
      expect(lane.delay).toBeLessThanOrEqual(650);
    }
  });

  it("draws each line in proportion to its distance", () => {
    const { lanes, broken } = stageLayout(
      showRows(field([103]), HOME, DESKTOP).rows,
      size,
    );
    expect(broken).toBeNull();
    const [far, near] = [lanes[0], lanes[1]];
    expect(far.length / near.length).toBeCloseTo(
      Number(far.row.margin) / Number(near.row.margin),
      2,
    );
  });
});

describe("paging", () => {
  it.each([
    // [entries, paid, frame]
    [60, 25, DESKTOP],
    [60, 27, { ...DESKTOP, headlineRows: 14 }],
    [60, 3, { ...DESKTOP, headlineRows: 14 }],
    [60, 57, DESKTOP],
    [60, 27, { ...DESKTOP, headlineRows: 22 }],
    [200, 100, DESKTOP],
    [200, 100, PHONE],
    [15, 2, DESKTOP],
    [2, 1, DESKTOP],
  ])(
    "shows every row of %i entries, %i paid, in both directions",
    (entries, paid, frame) => {
      const rows = pictureRows(finished(ladder(300, entries), paid, [0]), "me");
      let shown = showRows(rows, HOME, frame);
      const walk = (up: boolean) => {
        const seen = new Set<number>();
        for (let turn = 0; turn < 40; turn += 1) {
          for (const row of shown.rows) seen.add(row.indexes[0] ?? -1);
          if ((up ? shown.above : shown.below) === 0) return seen;
          const start = pageStart(rows, shown, frame, up);
          shown = showRows(rows, { kind: "page", start, picked: null }, frame);
          // No row below the line sits beside the result, which is there while any row is above it.
          const covered = shown.rows.slice(
            0,
            Math.max(0, frame.headlineRows + Math.min(0, shown.start)),
          );
          if (!frame.stacked && shown.rows[0]?.cashed) {
            expect(covered.every((row) => row.cashed)).toBe(true);
          }
        }
        throw new Error("paging never ended");
      };
      walk(true);
      expect(walk(false).size).toBe(entries);
      expect(walk(true).size).toBe(entries);
    },
  );

  it("leaves empty rows above when too few are paid to fill the result's side", () => {
    const rows = pictureRows(finished(ladder(300, 40), 3), "me");
    const shown = showRows(rows, HOME, DESKTOP);
    expect(shown.start).toBe(3 - DESKTOP.headlineRows);
    expect(shown.above).toBe(0);
    expect(shown.rows).toHaveLength(DESKTOP.count + shown.start);
  });
});

describe("laying out a picture", () => {
  const measure: Measure & { width: number } = {
    width: 390,
    stacked: true,
    viewport: 844,
    pictureTop: 300,
    headlineFoot: 0,
    replay: true,
  };

  it("lays a broken scale out again with room for its label", () => {
    // Every row far past the line: 80 paid, the user 60 places above the last paid one.
    const contest = finished(ladder(300, 80), 80, [20]);
    contest.entries.push({
      name: "last",
      rank: 81,
      points: 100,
      payoutCents: 0,
    });
    contest.paidPlaces = 81;
    const laid = layPicture({
      contest,
      username: "me",
      view: HOME,
      measure,
    });
    expect(laid.layout.broken).not.toBeNull();
    expect(laid.shown.rows).toHaveLength(frameFor(measure, true).count);
    expect(laid.frame).toEqual(frameFor(measure, true));
  });

  it("keeps the user's bar visible on the cash line", () => {
    const laid = layPicture({
      contest: finished([9, 8, 7], 2, [1]),
      username: "me",
      view: HOME,
      measure,
    });
    const own = laid.layout.lanes.find((lane) => lane.row.mine);
    expect(own).toMatchObject({ length: 4, end: laid.layout.lineX + 4 });
  });

  it("grows the desktop picture to keep the tools under a long result", () => {
    const desktop = { ...measure, stacked: false, pictureTop: 60 };
    expect(pictureHeight(desktop)).toBe(784);
    expect(pictureHeight({ ...desktop, headlineFoot: 650 })).toBe(784);
    expect(pictureHeight({ ...desktop, headlineFoot: 700 })).toBe(834);
  });
});

describe("an entry far below a few paid rows", () => {
  it("shows only rows below the line, clear of the result", () => {
    const rows = pictureRows(finished(ladder(300, 60), 3, [19]), "me");
    const shown = showRows(rows, HOME, DESKTOP);
    expect(shown.rows.some((row) => row.cashed)).toBe(false);
    expect(shown.rows.some((row) => row.best)).toBe(true);
  });
});
