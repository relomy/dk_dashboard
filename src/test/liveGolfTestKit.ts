import { within } from "@testing-library/react";
import golfGolden from "../../contract/goldens/golf.json";
import assumedCutGolden from "../../contract/goldens/golf_assumed_cut.json";
import { playerRow, playersTable, type Json } from "./liveHarness";

// Live golf route tests run over the producer's synthetic golf goldens: snapshots taken at 12:00:00Z
// whose DataGolf update time is 11:56:30Z, with every golfer but Sahith Theegala matched.

export const PATH = "/live/golf";

/** The golden with no cut in play. */
export function golf(): Json {
  return structuredClone(golfGolden);
}

/** The golden with a cut in play: `make_cut_pct` on the golfers and a `live_cut` on the sport. */
export function golfWithCut(): Json {
  return structuredClone(assumedCutGolden);
}

/** The Players table's column names, in order. */
export function columns(): string[] {
  return within(playersTable())
    .getAllByRole("columnheader")
    .map((header) => header.textContent ?? "");
}

/** A golfer's cell under a Players table column. */
export function cell(golfer: string, column: string) {
  const headers = columns();
  const index = headers.indexOf(column);
  if (index < 0)
    throw new Error(`No ${column} column among ${headers.join(", ")}`);
  return within(playerRow(golfer)).getAllByRole("cell")[index];
}
