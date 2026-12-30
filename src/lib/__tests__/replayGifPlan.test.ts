import { expect, it } from "vitest";
import {
  FINAL_MS,
  GIF_MS,
  gifPlan,
  lineRuns,
  lineupGroups,
  type GifShot,
} from "../replayGif/plan";
import type { Replay, ReplayLineup, ReplayVip } from "../replay";
import { replay, vip } from "./replayTestKit";

const total = (shots: GifShot[]) =>
  shots.reduce((sum, shot) => sum + shot.delayMs, 0);

/** A contest of `steps` five-minute updates, the VIPs' margins swinging throughout. */
function long(steps: number, turningPoints: number): Replay {
  const points = (offset: number) =>
    Array.from({ length: steps }, (_, step) => 100 + ((step + offset) % 7) - 3);
  const found: ReplayVip = vip({
    points: points(0),
    rank: points(0),
    turningPoints: Array.from({ length: turningPoints }, (_, index) => ({
      step: 2 + Math.floor((index * (steps - 4)) / turningPoints),
      kind: "gain" as const,
      margin: 1,
      player: null,
    })),
  });
  return replay({
    steps: Array.from({ length: steps }, (_, step) => ({
      at: new Date(Date.UTC(2026, 11, 20, 18, step * 5)).toISOString(),
      cashPoints: 100,
      gapBefore: false,
    })),
    vips: [found],
  });
}

it.each([
  [6, 0],
  [40, 1],
  [127, 4],
  [127, 30],
  [400, 60],
])(
  "lasts 13 seconds with %i steps and %i turning points",
  (steps, turningPoints) => {
    const plan = gifPlan(long(steps, turningPoints), 0);
    expect(total(plan.shots)).toBe(GIF_MS);
    expect(total(plan.shots.filter((shot) => shot.final))).toBe(FINAL_MS);
    expect(plan.holds.length).toBeLessThanOrEqual(4);
    // A GIF says whole hundredths of a second, and browsers slow anything under two.
    for (const { delayMs } of plan.shots) {
      expect(delayMs % 10).toBe(0);
      expect(delayMs).toBeGreaterThanOrEqual(20);
    }
  },
);

it("holds one opening frame and ends on the last step", () => {
  const plan = gifPlan(long(127, 4), null);
  expect(plan.shots[0]).toMatchObject({ opening: true, delayMs: 1_500 });
  expect(plan.shots.filter((shot) => shot.opening)).toHaveLength(1);
  expect(plan.shots.at(-1)).toMatchObject({ step: 126, final: true });
});

it("pauses on a crossing of the cash line before a bigger swing", () => {
  const found = long(127, 0);
  found.vips[0].turningPoints = [20, 40, 60, 80, 100].map((step, index) => ({
    step,
    kind: index === 4 ? "into_cash" : "gain",
    margin: 1,
    player: null,
  }));
  expect(gifPlan(found, 0).holds).toContain(100);
});

const lineup = (
  keys: (string | null)[],
  fromStep = 0,
  captain = 0,
): ReplayLineup => ({
  fromStep,
  slots: keys.map((playerKey, index) => ({
    slot: index === captain ? "CPT" : "FLEX",
    playerKey,
    multiplier: index === captain ? 1.5 : 1,
  })),
});

const holding = (...lineups: ReplayLineup[][]) =>
  replay({
    vips: lineups.map((items, index) =>
      vip({ key: `v${index}`, lineups: items }),
    ),
  });

it("groups VIPs holding the same players in any order, the Captain apart", () => {
  const found = holding(
    [lineup(["a", "b", "c"])],
    [lineup(["a", "c", "b"])],
    [lineup(["b", "a", "c"])],
  );
  expect(lineupGroups(found, 0)).toEqual([[0, 1], [2]]);
});

it("splits them from the step their players differ", () => {
  const found = holding(
    [lineup(["a", "b"])],
    [lineup(["a", "b"]), lineup(["a", "d"], 3)],
  );
  expect(lineupGroups(found, 2)).toEqual([[0, 1]]);
  expect(lineupGroups(found, 3)).toEqual([[0], [1]]);
});

it("reads a hidden player from when the slot shows, and assumes nothing of one that never does", () => {
  const later = [lineup(["a", null]), lineup(["a", "b"], 3)];
  expect(lineupGroups(holding(later, later), 0)).toEqual([[0, 1]]);
  const never = [lineup(["a", null])];
  expect(lineupGroups(holding(never, never), 0)).toEqual([[0], [1]]);
});

it("starts a parting line on the shared one, and ends a joining line on it", () => {
  const found = holding(
    [lineup(["a", "b"])],
    [lineup(["a", "b"]), lineup(["a", "d"], 3)],
  );
  const groups = found.steps.map((_, step) => lineupGroups(found, step));
  expect(lineRuns(found, { groups, featured: null }, 1)).toEqual([[2, 3, 4]]);
  const joined = holding(
    [lineup(["a", "b"])],
    [lineup(["a", "d"]), lineup(["a", "b"], 3)],
  );
  const merged = joined.steps.map((_, step) => lineupGroups(joined, step));
  expect(lineRuns(joined, { groups: merged, featured: null }, 1)).toEqual([
    [0, 1, 2, 3],
  ]);
});
