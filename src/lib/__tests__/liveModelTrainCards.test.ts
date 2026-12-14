import { describe, expect, it } from "vitest";
import { load, modelOf } from "./liveModelTestKit";

interface CfbSnapshot {
  sports: {
    cfb: { players: unknown[]; contests: { train_clusters: unknown }[] };
  };
}

// What a Train's lineup cards read from the player pool.
describe("train lineup cards", () => {
  function lineupOf(signature: string, players: unknown[]) {
    const snapshot = load() as CfbSnapshot;
    snapshot.sports.cfb.players = players;
    snapshot.sports.cfb.contests[0]!.train_clusters = [
      { cluster_id: "t1", user_count: 3, rank: 1, lineup_signature: signature },
    ];
    const trains = modelOf(snapshot, "cfb").trains;
    if (trains.availability !== "available")
      throw new Error("Expected trains to be available");
    return trains.data.rows[0]?.players ?? [];
  }

  it("reads the stat line, projection and minutes-left clock from the pool, and the position as the slot", () => {
    const [live, noMinutes, later, done] = lineupOf(
      "Live Guy|Quiet Guy|Later Guy|Done Guy",
      [
        {
          name: "Live Guy",
          position: "QB",
          game_status: "In-Progress",
          time_remaining_minutes: 21.5,
          stats_text: "2 TD",
          rt_projection: 20,
        },
        { name: "Quiet Guy", position: "RB", game_status: "In-Progress" },
        {
          name: "Later Guy",
          position: "WR",
          game_status: "FSU@MIZZ 07:30PM ET",
          time_remaining_minutes: 60,
        },
        { name: "Done Guy", position: "TE", game_status: "Final" },
      ],
    );

    expect(live).toMatchObject({
      slot: "QB",
      stats: "2 TD",
      projection: 20,
      clock: "21.5 min",
    });
    // Never the raw status as the clock.
    expect(noMinutes).toMatchObject({
      stats: null,
      projection: null,
      clock: null,
    });
    expect(later?.clock).toBeNull();
    expect(done?.clock).toBe("Final");
  });

  it("falls back to the first roster position, not the joined list", () => {
    const [player] = lineupOf("Flex Guy", [
      { name: "Flex Guy", roster_positions: ["WR", "FLEX"] },
    ]);
    expect(player?.slot).toBe("WR");
  });
});
