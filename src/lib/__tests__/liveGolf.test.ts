import { describe, expect, it } from "vitest";
import type { LiveCut } from "../generated/snapshot";
import { behindLabel, summarizeLiveGolf } from "../liveGolf";
import { buildPlayerPool } from "../playerPool";
import type { Player } from "../types";

const SNAPSHOT_AT = "2026-10-04T12:00:00Z";

function minutesBefore(minutes: number): string {
  return new Date(Date.parse(SNAPSHOT_AT) - minutes * 60_000).toISOString();
}

type Golfer = { thru?: string; position?: string; tee_time?: string };

function summarize(golfers: Golfer[], lagMinutes: number) {
  const asOf = minutesBefore(lagMinutes);
  const players: Player[] = golfers.map((golfer, index) => ({
    name: `Golfer ${index}`,
    team: "",
    salary: 7000,
    ownership_pct: 10,
    live_golf: { ...golfer, as_of: asOf, matched_by: "exact" },
  }));
  const liveCut: LiveCut = {
    as_of: asOf,
    distribution: [{ score_to_par: 1, pct: 50 }],
  };
  return summarizeLiveGolf("golf", {
    players,
    pool: buildPlayerPool(players, ""),
    liveCut,
    snapshotAt: SNAPSHOT_AT,
  });
}

describe("behindLabel", () => {
  it.each([
    [15, "15m"],
    [59, "59m"],
    [60, "1h"],
    [119, "1h"],
    [120, "2h"],
    [720, "12h"],
    [1439, "23h"],
    [1440, "1d"],
    [2879, "1d"],
    [4320, "3d"],
  ])("labels %i minutes as %s", (minutes, label) => {
    expect(behindLabel(minutes)).toBe(label);
  });
});

describe("summarizeLiveGolf behind", () => {
  it("shows nothing at 14 minutes and the lag from 15", () => {
    expect(summarize([{ thru: "9" }], 14)?.behindMinutes).toBeNull();
    expect(summarize([{ thru: "9" }], 15)?.behindMinutes).toBe(15);
    expect(summarize([{ thru: "9" }], 1440)?.behindMinutes).toBe(1440);
  });

  it("shows the badge while a golfer is mid-round, on the table and the card", () => {
    const summary = summarize([{ thru: "9" }, { thru: "F" }], 720);
    expect(summary?.behindMinutes).toBe(720);
    expect(summary?.projectedCut?.behindMinutes).toBe(720);
  });

  it.each<[string, Golfer[]]>([
    ["finished", [{ thru: "F" }]],
    ["tee times", [{ tee_time: "1:45" }]],
    ["withdrawn", [{ position: "WD" }]],
    ["all three", [{ thru: "F" }, { tee_time: "1:45" }, { position: "WD" }]],
  ])("hides the badge when every golfer is %s", (_name, golfers) => {
    const summary = summarize(golfers, 720);
    expect(summary?.behindMinutes).toBeNull();
    expect(summary?.projectedCut?.behindMinutes).toBeNull();
  });

  it("shows none with no Live golf at all", () => {
    const players: Player[] = [
      { name: "Golfer", team: "", salary: 7000, ownership_pct: 10 },
    ];
    const summary = summarizeLiveGolf("golf", {
      players,
      pool: buildPlayerPool(players, ""),
      liveCut: undefined,
      snapshotAt: SNAPSHOT_AT,
    });
    expect(summary?.behindMinutes).toBeNull();
  });
});
