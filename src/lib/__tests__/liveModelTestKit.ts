// Exported by the dk_results producer; provenance in public/mock/PRODUCER_FIXTURE.md.
// cfb carries `metrics.threat`; mlb carries no `metrics` at all (the missing-metrics variant).
import producerSnapshot from "../../../public/mock/snapshots/live-2026-10-03T20-48-31Z.json";
import assumedCutGolden from "../../../contract/goldens/golf_assumed_cut.json";
import { buildLiveModel, type LiveModel } from "../liveModel";
import { asSupportedSnapshot } from "./supportedSnapshot";

export const VIP_KEY = "5067365318";
export const VIP_NAME = "cglenn91";

/* oxlint-disable typescript/no-explicit-any -- Fixtures deliberately model malformed producer payloads. */
export type Json = any;

export function load(): Json {
  return structuredClone(producerSnapshot);
}

export function contestOf(snapshot: Json, sport = "cfb"): Json {
  return snapshot.sports[sport].contests[0];
}

export function addVip(
  snapshot: Json,
  sport = "cfb",
  overrides: Json = {},
): Json {
  const vip = {
    entry_key: VIP_KEY,
    display_name: VIP_NAME,
    players_live: [{ slot: "QB", player_name: "Ashton Daniels" }],
    ...overrides,
  };
  contestOf(snapshot, sport).vip_lineups = [vip];
  return vip;
}
/* oxlint-enable typescript/no-explicit-any */

/** A golfer's Live golf state, as the badge rule reads it. */
export type Golfer = { thru?: string; position?: string; tee_time?: string };

/**
 * The golf golden with a cut in play, taken at `snapshotAt`: its players reduced to `golfers` (none for
 * no Live golf at all), DataGolf's update time `lagMinutes` before the snapshot.
 */
export function golfSnapshot(
  golfers: Golfer[] | null,
  lagMinutes: number,
  snapshotAt = "2026-10-04T12:00:00Z",
): Json {
  const snapshot: Json = structuredClone(assumedCutGolden);
  const asOf = new Date(
    Date.parse(snapshotAt) - lagMinutes * 60_000,
  ).toISOString();
  snapshot.snapshot_at = snapshotAt;
  snapshot.sports.golf.live_cut.as_of = asOf;
  const all: Json[] = snapshot.sports.golf.players;
  const players = all.slice(0, golfers?.length ?? 1);
  snapshot.sports.golf.players = players;
  players.forEach((player, index) => {
    if (golfers === null) delete player.live_golf;
    else
      player.live_golf = {
        ...golfers[index],
        as_of: asOf,
        matched_by: "exact",
      };
  });
  return snapshot;
}

export function build(snapshot: unknown, sport = "cfb") {
  return buildLiveModel(asSupportedSnapshot(snapshot), sport);
}

export function modelOf(snapshot: unknown, sport = "cfb"): LiveModel {
  const result = build(snapshot, sport);
  if (result.kind !== "ready")
    throw new Error(`Expected a renderable model, got ${result.reason.kind}`);
  return result.model;
}
