import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { parseReplay } from "../replay";

const json = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));
const MOCKS = "public/mock/results/replay";
const GOLDENS = "contract/replay-goldens";

/** One step, one player, one VIP, as the producer words it. */
function file() {
  return {
    schema_version: 1,
    contest_id: "123",
    sport: "nfl",
    contest_name: "Double Up",
    start_time: null,
    ends_final: true,
    paid_places: 160,
    entry_count: null,
    steps: [{ at: "2026-12-20T18:00:00Z", cash_points: null }],
    players: {
      p: { name: "Ari Alder", points: [null], status: ["benched"] },
    },
    vips: [
      {
        entry_key: "e",
        name: "maple_run",
        points: [4],
        rank: [null],
        lineups: [{ from_step: 0, slots: [{ slot: "QB" }] }],
        turning_points: [
          { step: 0, kind: "gain", margin: 1, player: null as unknown },
        ],
      },
    ],
  };
}

describe("parseReplay", () => {
  it("reads unknown values as null and a slot without a player as hidden", () => {
    const replay = parseReplay(file());

    expect(replay.entryCount).toBeNull();
    expect(replay.steps[0]).toMatchObject({
      cashPoints: null,
      gapBefore: false,
    });
    expect(replay.players.p?.status).toEqual([null]);
    expect(replay.vips[0]?.lineups[0]?.slots).toEqual([
      { slot: "QB", playerKey: null, multiplier: 1 },
    ]);
  });

  it.each<[string, (bad: ReturnType<typeof file>) => unknown]>([
    ["another version", (bad) => ({ ...bad, schema_version: 2 })],
    ["no steps", (bad) => ({ ...bad, steps: [] })],
    [
      "a per-step list of the wrong length",
      (bad) => ({ ...bad, vips: [{ ...bad.vips[0], points: [1, 2] }] }),
    ],
    [
      "a turning point past the last step",
      (bad) => ({
        ...bad,
        vips: [
          {
            ...bad.vips[0],
            turning_points: [{ step: 1, kind: "gain", margin: 0 }],
          },
        ],
      }),
    ],
    ["not an object", () => []],
  ])("refuses %s", (_, change) => {
    expect(() => parseReplay(change(file()))).toThrow(
      "Invalid replay response.",
    );
  });

  it.each(readdirSync(MOCKS))("reads the synthetic fixture %s", (name) => {
    const { length } = parseReplay(json(`${MOCKS}/${name}`)).vips;
    // 900000007 is the contest with no VIPs; every other has at least three.
    if (name === "900000007.json") expect(length).toBe(0);
    else expect(length).toBeGreaterThanOrEqual(3);
  });

  // The producer's goldens arrive with `npm run contract:sync` once its schema is pinned.
  it.runIf(existsSync(GOLDENS))("reads the producer's goldens", () => {
    for (const name of readdirSync(GOLDENS)) {
      expect(() => parseReplay(json(`${GOLDENS}/${name}`)), name).not.toThrow();
    }
  });
});
