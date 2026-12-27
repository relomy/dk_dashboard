/**
 * A contest's replay file, served by `/api/replay`: `results/replay/<contest_id>.json` once it has finished, else
 * `results/live-replay/<contest_id>.json` while it runs (relomy/dk_results#495), which adds `live: true`.
 * dk_results owns the format (relomy/dk_results#493, version 1). Its schema is not published yet, so
 * these types are written by hand; `npm run contract:sync` takes the schema and golden once it is.
 */

/** The only `schema_version` this module reads. */
const SCHEMA_VERSION = 1;

export type ReplayPlayerStatus = "upcoming" | "live" | "final";

export interface ReplayStep {
  /** UTC ISO time of the snapshot. */
  at: string;
  cashPoints: number | null;
  /** Snapshots are missing just before this step. */
  gapBefore: boolean;
}

export interface ReplayPlayer {
  name: string;
  position: string | null;
  team: string | null;
  ownershipPct: number | null;
  gameStart: string | null;
  /** Per step, without the Captain multiplier. */
  points: (number | null)[];
  status: (ReplayPlayerStatus | null)[];
}

export interface ReplaySlot {
  slot: string;
  /** Null while DraftKings hides the player. */
  playerKey: string | null;
  multiplier: number;
}

export interface ReplayLineup {
  fromStep: number;
  slots: ReplaySlot[];
}

export type TurningPointKind = "into_cash" | "out_of_cash" | "gain" | "loss";

export interface TurningPoint {
  step: number;
  kind: TurningPointKind;
  margin: number;
  /** Null when no player explains it. */
  player: {
    /** May be absent from `players` when no VIP rostered them. */
    playerKey: string | null;
    name: string;
    gained: number;
    rostered: boolean;
    ownershipPct: number | null;
  } | null;
}

export interface ReplayVip {
  key: string;
  name: string;
  points: (number | null)[];
  rank: (number | null)[];
  /** Oldest first; a new item only when the lineup changes. */
  lineups: ReplayLineup[];
  turningPoints: TurningPoint[];
}

export interface Replay {
  contestId: string;
  sport: string;
  contestName: string;
  startTime: string | null;
  /** False when the file stops before the contest ended, so nothing in it is final. */
  endsFinal: boolean;
  /** The file written while the contest runs. A finished replay's file never says so. */
  live: boolean;
  paidPlaces: number | null;
  entryCount: number | null;
  steps: ReplayStep[];
  players: Record<string, ReplayPlayer>;
  vips: ReplayVip[];
}

/** A live file that hasn't seen the contest end, so more may follow. */
export const isOpen = (replay: Replay) => replay.live && !replay.endsFinal;

const invalid = () => new Error("Invalid replay response.");

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw invalid();
  return value as Record<string, unknown>;
}

function array(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw invalid();
  return value;
}

function text(value: unknown): string {
  if (typeof value !== "string" || value === "") throw invalid();
  return value;
}

const optionalText = (value: unknown) =>
  typeof value === "string" && value !== "" ? value : null;

const optionalNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

function number(value: unknown): number {
  const found = optionalNumber(value);
  if (found === null) throw invalid();
  return found;
}

/** An array with one value per step. */
function perStep<T>(
  value: unknown,
  steps: number,
  read: (item: unknown) => T,
): T[] {
  const items = array(value);
  if (items.length !== steps) throw invalid();
  return items.map(read);
}

function status(value: unknown): ReplayPlayerStatus | null {
  return value === "upcoming" || value === "live" || value === "final"
    ? value
    : null;
}

function step(value: unknown): ReplayStep {
  const item = object(value);
  const at = text(item.at);
  if (Number.isNaN(Date.parse(at))) throw invalid();
  return {
    at,
    cashPoints: optionalNumber(item.cash_points),
    gapBefore: item.gap_before === true,
  };
}

function player(value: unknown, steps: number): ReplayPlayer {
  const item = object(value);
  return {
    name: text(item.name),
    position: optionalText(item.position),
    team: optionalText(item.team),
    ownershipPct: optionalNumber(item.ownership_pct),
    gameStart: optionalText(item.game_start),
    points: perStep(item.points, steps, optionalNumber),
    status: perStep(item.status, steps, status),
  };
}

function lineup(value: unknown): ReplayLineup {
  const item = object(value);
  return {
    fromStep: number(item.from_step),
    slots: array(item.slots).map((raw) => {
      const slot = object(raw);
      return {
        slot: text(slot.slot),
        playerKey: optionalText(slot.player_key),
        multiplier: optionalNumber(slot.multiplier) ?? 1,
      };
    }),
  };
}

const KINDS = new Set<unknown>(["into_cash", "out_of_cash", "gain", "loss"]);

function turningPoint(value: unknown, steps: number): TurningPoint {
  const item = object(value);
  const at = number(item.step);
  if (!Number.isInteger(at) || at < 0 || at >= steps) throw invalid();
  if (!KINDS.has(item.kind)) throw invalid();
  const by = item.player ? object(item.player) : null;
  return {
    step: at,
    kind: item.kind as TurningPointKind,
    margin: number(item.margin),
    player: by && {
      playerKey: optionalText(by.player_key),
      name: text(by.name),
      gained: number(by.gained),
      rostered: by.rostered === true,
      ownershipPct: optionalNumber(by.ownership_pct),
    },
  };
}

function vip(value: unknown, steps: number): ReplayVip {
  const item = object(value);
  return {
    key: text(item.entry_key),
    name: text(item.name),
    points: perStep(item.points, steps, optionalNumber),
    rank: perStep(item.rank, steps, optionalNumber),
    lineups: array(item.lineups)
      .map(lineup)
      .sort((a, b) => a.fromStep - b.fromStep),
    turningPoints: array(item.turning_points)
      .map((point) => turningPoint(point, steps))
      .sort((a, b) => a.step - b.step),
  };
}

/** Reads the `/api/replay` payload. A file the page cannot draw faithfully throws, as a load error. */
export function parseReplay(payload: unknown): Replay {
  const file = object(payload);
  if (file.schema_version !== SCHEMA_VERSION) throw invalid();
  const steps = array(file.steps).map(step);
  if (steps.length === 0) throw invalid();
  return {
    contestId: text(file.contest_id),
    sport: text(file.sport),
    contestName: text(file.contest_name),
    startTime: optionalText(file.start_time),
    endsFinal: file.ends_final === true,
    live: file.live === true,
    paidPlaces: optionalNumber(file.paid_places),
    entryCount: optionalNumber(file.entry_count),
    steps,
    players: Object.fromEntries(
      Object.entries(object(file.players)).map(([key, value]) => [
        key,
        player(value, steps.length),
      ]),
    ),
    vips: array(file.vips).map((item) => vip(item, steps.length)),
  };
}
