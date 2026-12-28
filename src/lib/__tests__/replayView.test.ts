import { describe, expect, it } from "vitest";

import type { ReplayStep, TurningPoint } from "../replay";
import { replayChart } from "../replayChart";
import { replayLineup } from "../replayLineup";
import {
  marginAt,
  replayCaption,
  replayFacts,
  replayGaps,
  replayPanel,
  timeLabel,
  turningText,
} from "../replayView";
import { replay, vip } from "./replayTestKit";

const gained = {
  playerKey: "a",
  name: "Ari Alder",
  gained: 4,
  rostered: true,
  ownershipPct: 30,
};

const point = (over: Partial<TurningPoint> = {}): TurningPoint => ({
  step: 4,
  kind: "gain",
  margin: 8,
  player: gained,
  ...over,
});

const withoutCashLine = (step: ReplayStep): ReplayStep => ({
  ...step,
  cashPoints: null,
});

describe("replayPanel", () => {
  const data = replay();

  it("words the margin at the step, and says final only at the end", () => {
    expect(replayPanel(data, vip(), 1)).toMatchObject({
      mood: "not-cashing",
      status: "Not cashing",
      headline: "−2.00",
      sub: "points short of cash",
      aside: { strong: "#200", rest: "of 367" },
    });
    expect(replayPanel(data, vip(), 5)).toMatchObject({
      headline: "On the line",
      status: "Final, cashed",
      sub: "level with the cash line",
    });
    expect(replayPanel({ ...data, endsFinal: false }, vip(), 5).status).toBe(
      "Cashing",
    );
  });

  it("leaves out an unknown entry count", () => {
    expect(replayPanel({ ...data, entryCount: null }, vip(), 2).aside).toEqual({
      strong: "#90",
      rest: "",
    });
  });

  it("says so when the VIP has no score, or the step no cash line", () => {
    const unscored = vip({ points: [null, 1, 1, 1, 1, 1] });
    expect(replayPanel(data, unscored, 0).headline).toBe("No score");
    const lineless = replay({
      steps: data.steps.map(withoutCashLine),
    });
    expect(replayPanel(lineless, vip(), 2)).toMatchObject({
      status: "No cash line in the feed",
      headline: "#90",
    });
    expect(marginAt(lineless, vip(), 2)).toBeNull();
  });
});

describe("replayFacts", () => {
  it("counts the steps after scoring began, and says so far when unfinished", () => {
    // Margins from step 1: −2, +2, −1, +8, 0.
    expect(replayFacts(replay(), vip()).map(({ value }) => value)).toEqual([
      "60%",
      "+8.00",
      "−2.00",
    ]);
    expect(replayFacts(replay({ endsFinal: false }), vip())[0]?.sub).toBe(
      "of the slate so far",
    );
  });
});

describe("turningText", () => {
  const data = replay();

  it("names a rostered gain with the player's score so far", () => {
    expect(turningText(data, point())).toMatchObject({
      title: "Ari Alder +4.00",
      detail: "9.00 so far",
    });
  });

  it("drops the score for a player the file doesn't list", () => {
    const unknown = point({ player: { ...gained, playerKey: "zz" } });
    expect(turningText(data, unknown).detail).toBeNull();
  });

  it("names a missed player with their share of entries", () => {
    const missed = point({
      kind: "loss",
      player: { ...gained, rostered: false },
    });
    expect(turningText(data, missed)).toMatchObject({
      title: "Missed Ari Alder +4.00",
      detail: "on 30% of entries",
    });
    expect(turningText(data, { ...missed, kind: "out_of_cash" })).toMatchObject(
      {
        title: "Out of the cash",
        detail: "Ari Alder +4.00, on 30% of entries",
      },
    );
  });

  it("says what the cash line did when no player explains it", () => {
    expect(
      turningText(data, point({ kind: "loss", player: null })),
    ).toMatchObject({
      title: "Dropped back",
      detail: "The cash line rose",
    });
  });
});

describe("replayCaption", () => {
  const marked = vip({ turningPoints: [point({ step: 2 })] });

  it("gives the span at rest, then the latest turning point", () => {
    expect(replayCaption(replay(), marked, null).title).toBe(
      "Replay the slate",
    );
    expect(
      replayCaption(replay({ endsFinal: false }), marked, null).title,
    ).toBe("Replay so far");
    expect(replayCaption(replay(), marked, 1)).toEqual({
      title: "No turning points yet",
      detail: null,
    });
    expect(replayCaption(replay(), marked, 3).title).toBe("Ari Alder +4.00");
  });
});

it("adds the weekday to times when the replay runs over several days", () => {
  const data = replay();
  expect(timeLabel(data, data.steps[0].at)).not.toMatch(/Sun|Mon|Sat/);
  const long = replay({
    steps: [data.steps[0], { ...data.steps[1], at: "2026-12-22T18:00:00Z" }],
  });
  expect(timeLabel(long, "2026-12-22T18:00:00Z")).toMatch(/Tue/);
});

describe("replayLineup", () => {
  const data = replay();

  it("multiplies the Captain and keeps a hidden slot locked and last", () => {
    const [captain, hidden] = replayLineup(data, vip(), 2);
    expect(captain).toMatchObject({
      name: "Ari Alder",
      points: "6.00",
      captain: true,
    });
    expect(hidden).toMatchObject({ name: "Locked", locked: true });
  });

  it("shows a player yet to start without a score, once revealed", () => {
    const waiting = replayLineup(data, vip(), 3)[1];
    expect(waiting).toMatchObject({
      name: "Bo Brook",
      points: "–",
      dimmed: true,
      statDot: "pre-game",
    });
  });

  it("adds what a live player gained in 15 minutes, never across a gap", () => {
    expect(replayLineup(data, vip(), 4)[0]?.statGain).toBe("+10.50 in 15m");
    expect(replayLineup(data, vip(), 5)[0]?.statGain).toBeUndefined();
  });
});

describe("replayChart", () => {
  const data = replay();

  it("breaks the lines at a gap and marks its stretch", () => {
    const chart = replayChart(data, 450, 200);
    expect(chart.lines[0]?.line.match(/M/g)).toHaveLength(2);
    expect(replayGaps(data)).toEqual([{ before: 4, after: 5 }]);
    expect(chart.gaps).toEqual([{ x: 200, width: 250 }]);
  });

  it("marks only the start times whose labels fit", () => {
    // Thirty tee times, half a minute apart, over the first quarter hour.
    const field = Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => [
        `golfer${i}`,
        {
          ...data.players.a,
          gameStart: new Date(
            Date.parse(data.steps[0].at) + i * 30_000,
          ).toISOString(),
        },
      ]),
    );
    const { starts } = replayChart(replay({ players: field }), 450, 200);

    expect(starts.map(({ x }) => x)).toEqual([0, 65, 130]);
    expect(starts.every(({ label }) => label.length > 0)).toBe(true);
  });

  it("places steps by time and finds the nearest one", () => {
    const chart = replayChart(data, 450, 200);
    expect(chart.xs).toEqual([0, 50, 100, 150, 200, 450]);
    expect(chart.stepAt(130)).toBe(3);
    expect(chart.stepAt(400)).toBe(5);
  });
});
