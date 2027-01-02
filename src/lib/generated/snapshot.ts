/* eslint-disable */
/**
 * GENERATED FILE: do not edit. Run `npm run contract:sync` to regenerate it from
 * contract/snapshot.schema.json, the schema relomy/dk_results exports.
 */

export type GeneratedAt = string;
export type Path = string;
export type Rule = string;
export type PresenceWarnings = PresenceWarning[];
export type ProducerCommit = string | null;
export type SchemaVersion = 3;
export type SnapshotAt = string;
/**
 * ISO-8601 UTC timestamp (YYYY-MM-DDTHH:MM:SSZ, the snapshot_at format) of when the producer first observed the contest completed.
 */
export type CompletedAt = string;
export type ContestId = string;
export type ContestKey = string;
export type ContestType = string;
export type Currency = string;
export type EntryFeeCents = number;
export type AvgSalaryPerPlayerRemaining = number;
export type CutoffType = "rank" | "points" | "unknown";
export type PointsCutoff = number;
export type RankCutoff = number;
export type UpdatedAt = string;
export type MaxEntries = number;
export type MaxEntriesPerUser = number | null;
export type CutoffPoints = number;
/**
 * @minItems 1
 */
export type PerVip = [DistanceToCashVip, ...DistanceToCashVip[]];
export type DisplayName = string;
export type EntryKey = string;
export type PointsDelta = number;
export type RankDelta = number;
export type VipEntryKey = string;
export type AvgPmrRemaining = number;
/**
 * @maxItems 10
 */
export type TopRemainingPlayers =
  | []
  | [TopRemainingPlayer]
  | [TopRemainingPlayer, TopRemainingPlayer]
  | [TopRemainingPlayer, TopRemainingPlayer, TopRemainingPlayer]
  | [TopRemainingPlayer, TopRemainingPlayer, TopRemainingPlayer, TopRemainingPlayer]
  | [TopRemainingPlayer, TopRemainingPlayer, TopRemainingPlayer, TopRemainingPlayer, TopRemainingPlayer]
  | [
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer
    ]
  | [
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer
    ]
  | [
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer
    ]
  | [
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer
    ]
  | [
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer,
      TopRemainingPlayer
    ];
export type OwnershipRemainingPct = number;
export type PlayerName = string;
export type UsersNotCashing = number;
/**
 * @minItems 1
 */
export type PerVip1 = [OwnershipSummaryVip, ...OwnershipSummaryVip[]];
export type DisplayName1 = string;
export type EntryKey1 = string;
export type IsPartial = boolean;
export type OwnershipInPlayPct = number;
export type TotalOwnershipPct = number;
export type VipEntryKey1 = string;
export type Scope = "vip_lineup";
export type Source = "vip_lineup_players";
export type FieldRemainingIsPartial = boolean;
export type FieldRemainingPct = number;
export type FieldRemainingScope = "contest_field";
export type FieldRemainingSource = "contest_standings_mean";
export type LeverageSemantics = "positive=unique";
export type OwnershipRemainingPct1 = number;
export type PlayerKey = string;
export type PlayerName1 = string;
export type VipCount = number;
export type TopSwingPlayers = SwingPlayer[];
export type DisplayName2 = string;
export type EntryKey2 = string;
export type FieldRemainingPct1 = number;
export type IsPartial1 = boolean;
export type UniquenessDeltaPct = number;
export type VipEntryKey2 = string;
export type VipRemainingPct = number;
export type VipVsFieldLeverage = VipVsFieldLeverage1[];
export type UpdatedAt1 = string;
export type Name = string;
export type PositionsPaid = number;
export type PrizePoolCents = number;
export type Sport = string;
export type Standings = StandingsRow[];
export type StartTime = string;
export type State = string;
/**
 * @minItems 1
 */
export type Lineup = [TrainSlot, ...TrainSlot[]];
export type IsLocked = boolean;
export type PlayerKey1 = string;
export type PlayerName2 = string;
export type Salary = number;
export type Slot = string;
export type TrainClusters = TrainCluster[];
export type DisplayName3 = string;
export type EntryKey3 = string;
export type IsLive = boolean;
export type IsLocked1 = boolean;
export type PlayerKey2 = string;
export type PlayerName3 = string;
export type Salary1 = number;
export type Slot1 = string;
export type PlayersLive = VipLineupSlot[];
export type Pmr = number;
export type Points = number;
export type Rank = number;
export type VipEntryKey3 = string;
export type VipLineups = VipLineupRow[];
export type Contests = Contest[];
/**
 * The DraftKings sport of this variant, e.g. `GOLF` for `pgashowdown`, `NFL` for `nflshowdown`.
 */
export type DraftkingsSport = string;
/**
 * The away team's abbreviation as DraftKings gives it.
 */
export type Away = string;
/**
 * DraftKings' competition ID; the stable key.
 */
export type CompetitionId = number;
/**
 * The home team's abbreviation as DraftKings gives it.
 */
export type Home = string;
/**
 * Scheduled start, ISO 8601 UTC.
 */
export type StartTime1 = string;
/**
 * `upcoming`, `live`, `final` (DraftKings `CompetitionOver` or `ScoresOfficial`, so scores may still be unofficial), or `unknown` for any other value.
 */
export type State1 = "upcoming" | "live" | "final" | "unknown";
/**
 * NBA and NFL games while `live`: game minutes left, or in overtime the minutes left in that period. Omitted when DraftKings' clock is missing or out of range.
 */
export type TimeRemainingMinutes = number;
/**
 * The draft group's games, ordered by `start_time` then `competition_id`. Omitted when the draftables read fails or yields no game.
 */
export type Games = Game[];
/**
 * DataGolf's update time, ISO 8601 UTC.
 */
export type AsOf = string;
/**
 * Sorted by score_to_par, ascending.
 *
 * @minItems 1
 */
export type Distribution = [CutScore, ...CutScore[]];
export type Pct = number;
export type ScoreToPar = number;
/**
 * Share of entries that used the player as Captain, in percentage points; `ownership_pct` includes it. 0 when nobody did. Omitted when the contest has no Captain slot or the standings carry no ownership yet.
 */
export type CaptainOwnershipPct = number;
/**
 * DataGolf's update time, ISO 8601 UTC.
 */
export type AsOf1 = string;
/**
 * DataGolf's golfer id, present whenever DataGolf sends it.
 */
export type DgId = number;
/**
 * DataGolf's name as sent; present exactly when matched_by is not exact.
 */
export type DgName = string;
/**
 * Chance of making the cut; only while a cut is in play.
 */
export type MakeCutPct = number;
/**
 * How the Golfer match was made.
 */
export type MatchedBy = "exact" | "correction" | "fuzzy";
/**
 * Leaderboard position as sent: "3", "T63", "WD".
 */
export type Position = string;
/**
 * Total score to par.
 */
export type ScoreToPar1 = number;
/**
 * Tee time as sent, for a golfer who has not started; never with thru.
 */
export type TeeTime = string;
/**
 * Holes completed today as sent: "F", "9".
 */
export type Thru = string;
/**
 * Today's score to par.
 */
export type Today = number;
/**
 * Chance of a top-10 finish.
 */
export type Top10Pct = number;
/**
 * Chance of a top-20 finish.
 */
export type Top20Pct = number;
/**
 * Chance of a top-5 finish.
 */
export type Top5Pct = number;
/**
 * Chance of winning.
 */
export type WinPct = number;
export type RtProjection = number;
export type StatsText = string;
export type TimeRemainingMinutes1 = number;
export type ValueIcon = "fire" | "ice";
export type Players = SportPlayer[];
export type ContestId1 = string;
export type ContestKey1 = string;
export type SelectedAt = string;
export type Status = "ok" | "stale" | "error";
export type UpdatedAt2 = string;
export type ContestId2 = string;
/**
 * As `contests[].contest_key` will be once the contest is live.
 */
export type ContestKey2 = string;
/**
 * As `sports.*.draftkings_sport`.
 */
export type DraftkingsSport1 = string;
/**
 * The contest's page on DraftKings.
 */
export type DraftkingsUrl = string;
export type Name1 = string;
/**
 * Scheduled start, ISO 8601 UTC. It is in the past once started.
 */
export type StartTime2 = string;
/**
 * VIPs seen entered at the last read. Empty if none or not read.
 */
export type Vips = string[];
/**
 * ISO 8601 UTC time the entrant list was last read. Omitted when it has not been read.
 */
export type VipsCheckedAt = string;
/**
 * False when `vips` may be only some of the VIPs entered.
 */
export type VipsComplete = boolean;

/**
 * A schema-3 live snapshot, keyed by lowercase sport name.
 */
export interface SnapshotEnvelope {
  generated_at: GeneratedAt;
  presence_warnings: PresenceWarnings;
  producer_commit: ProducerCommit;
  schema_version: SchemaVersion;
  snapshot_at: SnapshotAt;
  sports: Sports;
  upcoming_contests?: UpcomingContests;
}
/**
 * A presence rule the snapshot broke: the field left blank and the rule that expected it filled.
 */
export interface PresenceWarning {
  path: Path;
  rule: Rule;
}
/**
 * Empty only when `upcoming_contests` is present.
 */
export interface Sports {
  [k: string]: SportPayload;
}
/**
 * One sport's slice of the snapshot.
 */
export interface SportPayload {
  contests: Contests;
  draftkings_sport: DraftkingsSport;
  games?: Games;
  live_cut?: LiveCut;
  players: Players;
  primary_contest: PrimaryContest;
  status: Status;
  updated_at: UpdatedAt2;
}
/**
 * One DraftKings contest with its standings, VIP lineups and metrics.
 */
export interface Contest {
  completed_at?: CompletedAt;
  contest_id: ContestId;
  contest_key: ContestKey;
  contest_type: ContestType;
  currency: Currency;
  entry_fee_cents: EntryFeeCents;
  live_metrics?: LiveMetrics;
  max_entries: MaxEntries;
  max_entries_per_user: MaxEntriesPerUser;
  metrics?: ContestMetrics;
  name: Name;
  ownership_watchlist?: OwnershipWatchlist;
  positions_paid?: PositionsPaid;
  prize_pool_cents: PrizePoolCents;
  sport: Sport;
  standings: Standings;
  start_time: StartTime;
  state: State;
  train_clusters: TrainClusters;
  vip_lineups: VipLineups;
}
/**
 * The `contest.live_metrics` section: figures that move while the contest is live.
 */
export interface LiveMetrics {
  avg_salary_per_player_remaining?: AvgSalaryPerPlayerRemaining;
  cash_line?: CashLine;
  updated_at: UpdatedAt;
}
/**
 * Where the cash line sits: a rank, a points total, or both.
 */
export interface CashLine {
  cutoff_type: CutoffType;
  points_cutoff?: PointsCutoff;
  rank_cutoff?: RankCutoff;
}
/**
 * The `contest.metrics` section (derived contest metrics).
 */
export interface ContestMetrics {
  distance_to_cash?: DistanceToCash;
  non_cashing?: NonCashing;
  ownership_summary?: OwnershipSummary;
  threat?: Threat;
  updated_at: UpdatedAt1;
}
/**
 * Per-VIP distance to the cash line; present only when some VIP can be measured.
 */
export interface DistanceToCash {
  cutoff_points?: CutoffPoints;
  per_vip: PerVip;
}
/**
 * How far one tracked VIP is from the cash line.
 */
export interface DistanceToCashVip {
  display_name?: DisplayName;
  entry_key?: EntryKey;
  points_delta: PointsDelta;
  rank_delta?: RankDelta;
  vip_entry_key?: VipEntryKey;
}
/**
 * The tally of users below the cash line.
 *
 * `top_remaining_players` is only emitted for sports that tally it (not golf).
 */
export interface NonCashing {
  avg_pmr_remaining: AvgPmrRemaining;
  top_remaining_players?: TopRemainingPlayers;
  users_not_cashing: UsersNotCashing;
}
/**
 * A player still to play on non-cashing lineups.
 */
export interface TopRemainingPlayer {
  ownership_remaining_pct: OwnershipRemainingPct;
  player_name: PlayerName;
}
/**
 * Ownership summary over the tracked VIP lineups.
 */
export interface OwnershipSummary {
  per_vip: PerVip1;
  scope: Scope;
  source: Source;
}
/**
 * Ownership totals for one tracked VIP lineup.
 */
export interface OwnershipSummaryVip {
  display_name?: DisplayName1;
  entry_key?: EntryKey1;
  is_partial: IsPartial;
  ownership_in_play_pct?: OwnershipInPlayPct;
  total_ownership_pct: TotalOwnershipPct;
  vip_entry_key: VipEntryKey1;
}
/**
 * Threat metrics: swing players plus the field-remaining group (absent for sports with no Game status).
 */
export interface Threat {
  field_remaining_is_partial?: FieldRemainingIsPartial;
  field_remaining_pct?: FieldRemainingPct;
  field_remaining_scope?: FieldRemainingScope;
  field_remaining_source?: FieldRemainingSource;
  leverage_semantics?: LeverageSemantics;
  top_swing_players?: TopSwingPlayers;
  vip_vs_field_leverage?: VipVsFieldLeverage;
}
/**
 * A player whose result can swing VIPs against the field.
 */
export interface SwingPlayer {
  ownership_remaining_pct?: OwnershipRemainingPct1;
  player_key: PlayerKey;
  player_name: PlayerName1;
  vip_count: VipCount;
}
/**
 * One VIP's remaining ownership against the contest field's.
 */
export interface VipVsFieldLeverage1 {
  display_name: DisplayName2;
  entry_key: EntryKey2;
  field_remaining_pct: FieldRemainingPct1;
  is_partial: IsPartial1;
  uniqueness_delta_pct: UniquenessDeltaPct;
  vip_entry_key: VipEntryKey2;
  vip_remaining_pct: VipRemainingPct;
}
/**
 * The `contest.ownership_watchlist` section.
 */
export interface OwnershipWatchlist {
  [k: string]: unknown;
}
/**
 * One row of `contest.standings`.
 */
export interface StandingsRow {
  [k: string]: unknown;
}
/**
 * One train in `contest.train_clusters`: entries sharing points, pmr and visible lineup.
 *
 * Hidden pregame players may differ.
 *
 * `cluster_id` is unique within a contest and stable across snapshots while the train's entries are. Clusters that
 * would share an id keep it only for the one holding the smallest entry key; the others take
 * `sha1(lineup_signature + "|" + smallest entry key)[:12]`.
 *
 * `lineup` is one member's, in roster order, and is omitted when the full roster cannot be built. The others hold the
 * same visible players and Captain, possibly in different slots or with different slots hidden.
 */
export interface TrainCluster {
  lineup?: Lineup;
  [k: string]: unknown;
}
/**
 * One roster slot in a train's `lineup`.
 *
 * A revealed player carries `player_name`, spelled as in `players[]`, `player_key` when resolvable and the slot's own
 * `salary` when known. A locked slot (a player DraftKings has not revealed) is `{slot, is_locked: true}`.
 */
export interface TrainSlot {
  is_locked: IsLocked;
  player_key?: PlayerKey1;
  player_name?: PlayerName2;
  salary?: Salary;
  slot: Slot;
}
/**
 * One tracked VIP's lineup in `contest.vip_lineups`.
 *
 * Every field is omitted when the source cannot supply it; none is ever null.
 */
export interface VipLineupRow {
  display_name?: DisplayName3;
  entry_key?: EntryKey3;
  players_live?: PlayersLive;
  pmr?: Pmr;
  points?: Points;
  rank?: Rank;
  vip_entry_key?: VipEntryKey3;
}
/**
 * One roster slot in a VIP's `players_live`.
 *
 * A revealed player carries `player_key` when resolvable, `salary` when known
 * and `is_live`. A locked slot (a player DraftKings has not revealed) is
 * `{slot, player_name: "LOCKED 🔒", is_locked: true}` and carries none of those.
 */
export interface VipLineupSlot {
  is_live?: IsLive;
  is_locked?: IsLocked1;
  player_key?: PlayerKey2;
  player_name: PlayerName3;
  salary?: Salary1;
  slot: Slot1;
}
/**
 * One DraftKings Competition in the sport's draft group.
 */
export interface Game {
  away: Away;
  competition_id: CompetitionId;
  home: Home;
  start_time: StartTime1;
  state: State1;
  time_remaining_minutes?: TimeRemainingMinutes;
}
/**
 * Present on a golf sport payload while a cut is in play.
 */
export interface LiveCut {
  as_of: AsOf;
  distribution: Distribution;
}
/**
 * DataGolf's probability that the cut falls at one score to par.
 */
export interface CutScore {
  pct: Pct;
  score_to_par: ScoreToPar;
}
/**
 * One row of a sport payload's `players`.
 *
 * Not typed field by field yet, except `captain_ownership_pct`, `live_golf` and the Scorecard fields below,
 * each omitted when its source does not supply it. A `name` it carries has no leading or trailing whitespace.
 */
export interface SportPlayer {
  captain_ownership_pct?: CaptainOwnershipPct;
  live_golf?: LiveGolf;
  rt_projection?: RtProjection;
  stats_text?: StatsText;
  time_remaining_minutes?: TimeRemainingMinutes1;
  value_icon?: ValueIcon;
  [k: string]: unknown;
}
/**
 * Present on a golf row whose golfer matches a DataGolf golfer.
 */
export interface LiveGolf {
  as_of: AsOf1;
  dg_id?: DgId;
  dg_name?: DgName;
  make_cut_pct?: MakeCutPct;
  matched_by: MatchedBy;
  position?: Position;
  score_to_par?: ScoreToPar1;
  tee_time?: TeeTime;
  thru?: Thru;
  today?: Today;
  top10_pct?: Top10Pct;
  top20_pct?: Top20Pct;
  top5_pct?: Top5Pct;
  win_pct?: WinPct;
}
/**
 * The contest the sport payload is built around.
 */
export interface PrimaryContest {
  contest_id: ContestId1;
  contest_key: ContestKey1;
  selected_at: SelectedAt;
  selection_reason: SelectionReason;
}
/**
 * Why the primary contest was selected.
 */
export interface SelectionReason {
  [k: string]: unknown;
}
/**
 * Each sport's contest that has no live data yet, keyed as `sports` is; a sport may be in either or both. Omitted when there is none.
 */
export interface UpcomingContests {
  [k: string]: UpcomingContest;
}
/**
 * A sport's contest before its live data: still to start, or just started and not yet in `sports`.
 */
export interface UpcomingContest {
  contest_id: ContestId2;
  contest_key: ContestKey2;
  draftkings_sport: DraftkingsSport1;
  draftkings_url: DraftkingsUrl;
  name: Name1;
  start_time: StartTime2;
  vips: Vips;
  vips_checked_at?: VipsCheckedAt;
  vips_complete: VipsComplete;
}
