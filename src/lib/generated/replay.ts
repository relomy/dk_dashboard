/* eslint-disable */
/**
 * GENERATED FILE: do not edit. Run `npm run contract:sync` to regenerate it from
 * contract/replay.schema.json, the schema relomy/dk_results exports.
 */

export type CompletedAt = string | null;
export type ContestId = string;
export type ContestName = string;
/**
 * False when no snapshot of the completed contest exists.
 */
export type EndsFinal = boolean;
/**
 * The contest's entries; in a live file its maximum, which the real field can be under.
 */
export type EntryCount = number | null;
/**
 * Present only in results/live-replay/, the file written while the contest runs.
 */
export type Live = true;
export type PaidPlaces = number | null;
export type GameStart = string | null;
export type Name = string;
export type OwnershipPct = number | null;
/**
 * Per step, without the Captain multiplier.
 */
export type Points = (number | null)[];
export type Position = string | null;
/**
 * Per step.
 */
export type Status = (("upcoming" | "live" | "final") | null)[];
export type Team = string | null;
export type SchemaVersion = 1;
export type Sport = string;
export type StartTime = string;
/**
 * @minItems 1
 * @maxItems 200
 */
export type Steps = [ReplayStep, ...ReplayStep[]];
/**
 * The snapshot's snapshot_at, ISO 8601 UTC.
 */
export type At = string;
/**
 * The cash line in points; null when the snapshot had none.
 */
export type CashPoints = number | null;
/**
 * True when more than 12 minutes passed between two stored snapshots just before this step, judged before thinning.
 */
export type GapBefore = boolean;
export type EntryKey = string;
export type FromStep = number;
export type Multiplier = number;
export type PlayerKey = string | null;
export type Slot = string;
export type Slots = ReplaySlot[];
export type Lineups = ReplayLineup[];
export type Name1 = string;
export type Points1 = (number | null)[];
export type Rank = (number | null)[];
/**
 * @maxItems 7
 */
export type TurningPoints =
  | []
  | [TurningPoint]
  | [TurningPoint, TurningPoint]
  | [TurningPoint, TurningPoint, TurningPoint]
  | [TurningPoint, TurningPoint, TurningPoint, TurningPoint]
  | [TurningPoint, TurningPoint, TurningPoint, TurningPoint, TurningPoint]
  | [TurningPoint, TurningPoint, TurningPoint, TurningPoint, TurningPoint, TurningPoint]
  | [TurningPoint, TurningPoint, TurningPoint, TurningPoint, TurningPoint, TurningPoint, TurningPoint];
export type Kind = "into_cash" | "out_of_cash" | "gain" | "loss";
/**
 * VIP points minus the cash line at `step`.
 */
export type Margin = number;
/**
 * The player's own points, without the Captain multiplier.
 */
export type Gained = number;
export type Name2 = string;
export type OwnershipPct1 = number | null;
export type PlayerKey1 = string;
export type Rostered = boolean;
export type Step = number;
export type Vips = ReplayVip[];

/**
 * One contest's replay: a finished one, or with ``live`` one still being followed.
 */
export interface Replay {
  completed_at: CompletedAt;
  contest_id: ContestId;
  contest_name: ContestName;
  ends_final: EndsFinal;
  entry_count: EntryCount;
  live?: Live;
  paid_places: PaidPlaces;
  players: Players;
  schema_version: SchemaVersion;
  sport: Sport;
  start_time: StartTime;
  steps: Steps;
  vips: Vips;
}
export interface Players {
  [k: string]: ReplayPlayer;
}
/**
 * A player some VIP rostered. Arrays hold one value per step.
 */
export interface ReplayPlayer {
  game_start: GameStart;
  name: Name;
  ownership_pct: OwnershipPct;
  points: Points;
  position: Position;
  status: Status;
  team: Team;
}
/**
 * One stored snapshot of the contest.
 */
export interface ReplayStep {
  at: At;
  cash_points: CashPoints;
  gap_before: GapBefore;
}
/**
 * One VIP entry. `points` and `rank` hold one value per step.
 */
export interface ReplayVip {
  entry_key: EntryKey;
  lineups: Lineups;
  name: Name1;
  points: Points1;
  rank: Rank;
  turning_points: TurningPoints;
}
/**
 * A VIP's lineup from `from_step` until the next item: a new item only on a reveal or a late swap.
 */
export interface ReplayLineup {
  from_step: FromStep;
  slots: Slots;
}
/**
 * One roster slot; `player_key` is null while the player is hidden.
 */
export interface ReplaySlot {
  multiplier: Multiplier;
  player_key: PlayerKey;
  slot: Slot;
}
/**
 * A step where the VIP's margin over the cash line crossed it or moved sharply.
 */
export interface TurningPoint {
  kind: Kind;
  margin: Margin;
  player: TurningPointPlayer | null;
  step: Step;
}
/**
 * The player who best explains a turning point. `player_key` may be missing from `players`.
 */
export interface TurningPointPlayer {
  gained: Gained;
  name: Name2;
  ownership_pct: OwnershipPct1;
  player_key: PlayerKey1;
  rostered: Rostered;
}
