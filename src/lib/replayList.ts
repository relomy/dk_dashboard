/**
 * `results/replays.json`, served by `/api/replays`: every contest that has a replay, with each VIP's
 * margin to the cash line. dk_results owns the format (relomy/dk_results#498, version 1):
 * `docs/snapshot-schema/replay.md` in that repo.
 */

/** The only `schema_version` this module reads. */
const SCHEMA_VERSION = 1;

export interface ListedReplay {
  contestId: string;
  /** The snapshot's sport key, lowercase. */
  sport: string;
  name: string;
  /** ISO timestamp the contest started; null when unknown. */
  startTime: string | null;
  /** False when the replay stops before the contest ended, so its margins are not final. */
  endsFinal: boolean;
  /** The item points at the file written while the contest ran. */
  live: boolean;
  /** ISO timestamp after which the replay is gone; null when not said. */
  expiresAt: string | null;
  /** One per VIP, in the file's order: points from the cash line, null when unknown. */
  margins: (number | null)[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

function text(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

function time(value: unknown): string | null {
  const found = text(value);
  return found === null || Number.isNaN(Date.parse(found)) ? null : found;
}

function margin(value: unknown): number | null {
  const found = isObject(value) ? value.margin : null;
  return typeof found === "number" && Number.isFinite(found) ? found : null;
}

function parseItem(value: unknown): ListedReplay | null {
  if (!isObject(value) || !Array.isArray(value.vips)) return null;
  const contestId = text(value.contest_id);
  const sport = text(value.sport);
  const name = text(value.contest_name);
  if (!contestId || !/^\d+$/.test(contestId) || !sport || !name) return null;
  return {
    contestId,
    sport: sport.toLowerCase(),
    name,
    startTime: time(value.start_time),
    endsFinal: value.ends_final === true,
    live: value.live === true,
    expiresAt: time(value.expires_at),
    margins: value.vips.map(margin),
  };
}

/**
 * Reads the `/api/replays` payload. Items that cannot be identified are dropped; an unknown
 * `schema_version` throws, so a format change reads as a load error and not as "no replays".
 */
export function parseReplayList(payload: unknown): ListedReplay[] {
  if (
    !isObject(payload) ||
    payload.schema_version !== SCHEMA_VERSION ||
    !Array.isArray(payload.replays)
  ) {
    throw new Error("Invalid replay list response.");
  }
  return payload.replays
    .map(parseItem)
    .filter((item): item is ListedReplay => item !== null);
}
