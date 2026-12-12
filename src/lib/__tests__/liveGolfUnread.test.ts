import { describe, expect, it } from "vitest";
import golfGolden from "../../../contract/goldens/golf.json";
import { liveUnreadPaths } from "../liveUnreadPaths";
import { asSupportedSnapshot } from "./supportedSnapshot";

/** The golden golf snapshot keeping only the golfers whose Golfer match was `matchedBy`. */
function onlyMatched(matchedBy: string) {
  const raw = structuredClone(golfGolden);
  raw.sports.golf.players = raw.sports.golf.players.filter(
    (player) => player.live_golf?.matched_by === matchedBy,
  );
  return asSupportedSnapshot(raw);
}

describe("Live golf unread paths", () => {
  // The prod check fails on an unread path, so DataGolf's name must count as read with no fuzzy row.
  it("reads DataGolf's name on a snapshot with no fuzzy match", () => {
    expect(liveUnreadPaths(onlyMatched("correction"), "golf")).not.toContain(
      "sports.*.players[].live_golf.dg_name",
    );
  });
});
