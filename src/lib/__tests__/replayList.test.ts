import { describe, expect, it } from "vitest";
import { parseReplayList } from "../replayList";
// relomy/dk_results `contract/replay-list-goldens/replays.json` at 349cc2b (branch feat/replay-list).
import golden from "./fixtures/replay-list-golden.json";

const item = {
  contest_id: "900000001",
  sport: "nfl",
  contest_name: "NFL Double Up",
  start_time: "2026-12-20T18:00:00Z",
  completed_at: "2026-12-21T04:00:00Z",
  ends_final: true,
  paid_places: 160,
  entry_count: 367,
  expires_at: "2027-12-20T00:00:00Z",
  vips: [
    { entry_key: "a", name: "vip-a", margin: 12.5, rank: 3 },
    { entry_key: "b", name: "vip-b", margin: null, rank: null },
  ],
};

const list = (...replays: unknown[]) => ({ schema_version: 1, replays });

describe("parseReplayList", () => {
  it("reads every item of the producer's golden file", () => {
    expect(
      parseReplayList(golden).map((found) => [
        found.contestId,
        found.sport,
        found.live,
        found.margins,
      ]),
    ).toEqual([
      ["300", "nfl", true, []],
      ["200", "nba", true, [16.25, -8.5]],
      ["100", "nflshowdown", false, [7]],
    ]);
  });

  it("reads a contest and its VIP margins, keeping unknown ones as null", () => {
    expect(parseReplayList(list(item))).toEqual([
      {
        contestId: "900000001",
        sport: "nfl",
        name: "NFL Double Up",
        startTime: "2026-12-20T18:00:00Z",
        endsFinal: true,
        live: false,
        expiresAt: "2027-12-20T00:00:00Z",
        margins: [12.5, null],
      },
    ]);
  });

  it("marks an item that points at the live file", () => {
    const [found] = parseReplayList(
      list({ ...item, live: true, ends_final: false, vips: [] }),
    );

    expect(found).toMatchObject({ live: true, endsFinal: false, margins: [] });
  });

  it("drops items it cannot identify or whose VIPs are missing", () => {
    expect(
      parseReplayList(
        list(
          { ...item, contest_id: "x/1" },
          { ...item, contest_name: "" },
          { ...item, vips: undefined },
        ),
      ),
    ).toEqual([]);
  });

  it("throws on another schema version or shape", () => {
    expect(() => parseReplayList({ schema_version: 2, replays: [] })).toThrow(
      "Invalid replay list response.",
    );
    expect(() => parseReplayList({ schema_version: 1 })).toThrow(
      "Invalid replay list response.",
    );
  });
});
