import type { LiveContest as Contest } from "./interpretedSnapshot";
import { LOCKED_LABEL, parseLineupSignature } from "./lineup";
import { isCaptain } from "./lineupRules";
import type {
  LiveLineupPlayer,
  LiveStandingsRow,
  LiveTrain,
  LiveTrains,
  LiveVipTrainOverlap,
  Section,
} from "./liveModelTypes";
import {
  classifyGameStatus,
  cardClockText,
  clockOf,
  isSamePlayer,
  lineupPlayerRefs,
  lockedPlayer,
  matchupOf,
  nonEmptyString,
  poolPlayerOf,
  type PlayerRef,
  type PoolIndex,
} from "./livePlayers";
import { isGolfSport } from "./liveGolf";
import { available, UNAVAILABLE } from "./liveSections";
import { numberOrNull, readValueIcon, liveGolfOf } from "./playerPool";
import type { TrainLineupSlot } from "./types";

/** A VIP shares this many players or more with a Train before the VIP view points at it. */
export const TRAIN_NOTICE_MIN_SHARED = 4;

/** The train a VIP shares the most players with (ties: the larger train), if that reaches the notice threshold. */
export function closestTrain(
  trains: Section<LiveTrains>,
  vipIndex: number,
  slotCount: number,
): LiveVipTrainOverlap | null {
  if (trains.availability !== "available") return null;
  let best: { train: LiveTrain; shared: number } | null = null;
  for (const train of trains.data.rows) {
    const shared = train.vipOverlaps[vipIndex]?.shared ?? 0;
    if (
      !best ||
      shared > best.shared ||
      (shared === best.shared && train.entries > best.train.entries)
    ) {
      best = { train, shared };
    }
  }
  if (!best || best.shared < TRAIN_NOTICE_MIN_SHARED) return null;
  return {
    trainId: best.train.id,
    entries: best.train.entries,
    rank: best.train.rank,
    shared: best.shared,
    slotCount,
  };
}

/** One slot of a train's lineup, from its structured `lineup` or from its name-only signature. */
interface TrainSlot {
  /** As shown: trimmed, or the locked label. */
  label: string;
  locked: boolean;
  /** What the pool is matched on, as sent. */
  playerKey: string | null;
  name: string;
  /** Null from a signature, which names no slots. */
  assigned: { slot: string; salary: number | null } | null;
}

function isLineupSlot(value: unknown): value is TrainLineupSlot {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return (
    !!nonEmptyString(entry.slot) &&
    (entry.is_locked === true ||
      (typeof entry.player_name === "string" && !!entry.player_name.trim()))
  );
}

/** The structured `lineup` when every slot of it is usable, else the signature's names; never a mix. */
function trainSlots(row: Record<string, unknown>): TrainSlot[] {
  const lineup: unknown = row.lineup;
  if (
    Array.isArray(lineup) &&
    lineup.length > 0 &&
    lineup.every(isLineupSlot)
  ) {
    return lineup.map((entry) => {
      const locked = entry.is_locked === true;
      const name = locked ? "" : (entry.player_name ?? "");
      return {
        label: locked ? LOCKED_LABEL : name.trim(),
        locked,
        playerKey: locked ? null : nonEmptyString(entry.player_key),
        name,
        assigned: { slot: entry.slot, salary: numberOrNull(entry.salary) },
      };
    });
  }
  return parseLineupSignature(
    typeof row.lineup_signature === "string" ? row.lineup_signature : null,
  ).map(({ label, locked }) => ({
    label,
    locked,
    playerKey: null,
    name: label,
    assigned: null,
  }));
}

/**
 * A train's lineup as cards. Pool rows supply status, points, clock, stats and ownership; a player the pool lacks has none.
 * A structured lineup gives each slot and its salary. A Captain never takes the pool's salary, which is the Flex price.
 * A signature carries names only, so there the slot is the pool player's position and the salary the pool's.
 * `rt_projection` exists only for VIP-held players, so a train player outside every VIP lineup has none.
 */
function buildTrainPlayers(
  lineup: TrainSlot[],
  pool: PoolIndex,
  sport: string,
): LiveLineupPlayer[] {
  return lineup.map((entry, index) => {
    const key = `${index}-${entry.label}`;
    const { assigned } = entry;
    if (entry.locked) return lockedPlayer(key, assigned?.slot ?? "");
    const player = poolPlayerOf(
      { player_key: entry.playerKey ?? undefined, player_name: entry.name },
      pool,
    );
    const status = classifyGameStatus(player?.game_status);
    // A pre-game status is a start time the card does not repeat. A status that is no game status (golf's
    // tournament name) stays the clock, as it always was.
    const golf = isGolfSport(sport);
    // Golf Trains carry no stats or projection, and the status text is the clock.
    const clock = golf
      ? nonEmptyString(player?.game_status)
      : status === "pre-game"
        ? null
        : cardClockText(clockOf(player));
    const slot =
      assigned?.slot ?? player?.position ?? player?.roster_positions?.[0] ?? "";
    const pooledSalary = numberOrNull(player?.salary);
    return {
      key,
      slot,
      name: entry.label,
      playerKey: entry.playerKey ?? player?.player_key ?? null,
      locked: false,
      team: nonEmptyString(player?.team),
      position: nonEmptyString(player?.position),
      gameInfo: nonEmptyString(player?.game_status),
      gameStatus: status,
      points: numberOrNull(player?.fantasy_points),
      projection: golf ? null : numberOrNull(player?.rt_projection),
      clock,
      matchup: matchupOf(player),
      ownershipPct: numberOrNull(player?.ownership_pct),
      value: numberOrNull(player?.value),
      salary: assigned
        ? (assigned.salary ?? (isCaptain({ slot }) ? null : pooledSalary))
        : pooledSalary,
      valueIcon: readValueIcon(player?.value_icon),
      stats: golf ? null : nonEmptyString(player?.stats_text),
      liveGolf: liveGolfOf(player),
    };
  });
}

function minEntryKey(row: Record<string, unknown>): string | null {
  const keys = Array.isArray(row.entry_keys)
    ? row.entry_keys.filter((key): key is string => typeof key === "string")
    : [];
  return keys.reduce<string | null>(
    (min, key) => (min === null || key < min ? key : min),
    null,
  );
}

/**
 * The producer derives `cluster_id` from the lineup signature only, so clusters with the same
 * lineup but different points and pmr repeat it, and it does not keep their array order between
 * snapshots. The id is also the selection in `?train=`, so it must not depend on that order.
 * Among clusters sharing a `cluster_id`, the one with the smallest entry key keeps the bare id and
 * the rest get `<cluster_id>~<their smallest entry key>`, assigned in that key order. `~` never
 * appears in a producer id (12 hex characters), so a suffixed id cannot collide with a real one.
 * A cluster with no entry keys sorts last and takes an ordinal suffix (`~2`, `~3`...) instead.
 */
function assignTrainIds(
  rows: Record<string, unknown>[],
): Map<Record<string, unknown>, string> {
  const groups = new Map<string, Record<string, unknown>[]>();
  for (const row of rows) {
    const clusterId = row.cluster_id as string;
    groups.set(clusterId, [...(groups.get(clusterId) ?? []), row]);
  }
  const ids = new Map<Record<string, unknown>, string>();
  const used = new Set<string>();
  for (const [clusterId, group] of groups) {
    const keyed = group.map((row) => ({ row, key: minEntryKey(row) }));
    keyed.sort((x, y) =>
      x.key === y.key
        ? 0
        : x.key === null
          ? 1
          : y.key === null
            ? -1
            : x.key < y.key
              ? -1
              : 1,
    );
    keyed.forEach(({ row, key }, index) => {
      let id = index === 0 ? clusterId : `${clusterId}~${key ?? index + 1}`;
      for (let n = 2; used.has(id); n += 1) id = `${clusterId}~${n}`;
      used.add(id);
      ids.set(row, id);
    });
  }
  return ids;
}

/**
 * v3 `train_clusters` is a bare array. Rows without a string `cluster_id` and numeric `user_count`
 * are malformed and dropped; a non-empty list with no valid rows is treated as unavailable.
 */
export function buildTrains(
  contest: Contest,
  pool: PoolIndex,
  standings: Section<LiveStandingsRow[]>,
  sport: string,
): Section<LiveTrains> {
  const raw: unknown = contest.train_clusters;
  if (!Array.isArray(raw)) {
    return UNAVAILABLE;
  }

  const namesByEntryKey = new Map<string, string>();
  if (standings.availability === "available") {
    for (const row of standings.data) {
      if (row.name !== null) namesByEntryKey.set(row.key, row.name);
    }
  }
  const vipNames = contest.vip_lineups.map((lineup, index) => ({
    key:
      lineup.entry_key ||
      lineup.vip_entry_key ||
      lineup.display_name ||
      `vip-${index}`,
    name:
      lineup.display_name || lineup.entry_key || lineup.vip_entry_key || "VIP",
    players: lineupPlayerRefs(lineup),
  }));

  let rule: string | null = null;
  const rows: LiveTrain[] = [];
  const validRows: Record<string, unknown>[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (!nonEmptyString(row.cluster_id) || typeof row.user_count !== "number")
      continue;
    validRows.push(row);
  }
  const idsByRow = assignTrainIds(validRows);
  for (const row of validRows) {
    const id = idsByRow.get(row) as string;

    rule ??= nonEmptyString(row.cluster_rule);
    const slots = trainSlots(row);
    const entryKeys = Array.isArray(row.entry_keys)
      ? row.entry_keys.filter((key): key is string => typeof key === "string")
      : [];
    const structured = slots.some((slot) => slot.assigned);
    const trainRefs: PlayerRef[] = slots
      .filter((slot) => !slot.locked)
      .map((slot) => ({ playerKey: slot.playerKey, name: slot.label }));
    rows.push({
      id,
      entries: row.user_count as number,
      rank: numberOrNull(row.rank),
      points: numberOrNull(row.points),
      pmr: numberOrNull(row.pmr),
      lineup: slots.map(({ label, locked }) => ({ label, locked })),
      entryKeys,
      players: buildTrainPlayers(slots, pool, sport),
      ridingNames: entryKeys.flatMap((key) => {
        const name = namesByEntryKey.get(key);
        return name === undefined ? [] : [name];
      }),
      vipOverlaps: vipNames.map((vip) => ({
        key: vip.key,
        name: vip.name,
        // A signature has only names, so there two VIP players of one name count once.
        shared: new Set(
          vip.players
            .filter((player) =>
              trainRefs.some((ref) => isSamePlayer(player, ref)),
            )
            .map(
              (player) =>
                (structured ? player.playerKey : null) ?? player.name.trim(),
            ),
        ).size,
      })),
    });
  }

  if (raw.length > 0 && rows.length === 0) {
    return UNAVAILABLE;
  }

  rows.sort((a, b) => {
    if (a.rank === null || b.rank === null) {
      return (a.rank === null ? 1 : 0) - (b.rank === null ? 1 : 0);
    }
    return a.rank - b.rank;
  });

  return available({
    updatedAt: contest.live_metrics?.updated_at || null,
    rule,
    rows,
  });
}

/** The `count` largest trains: most entries first, then best rank (unranked last). */
export function largestTrains(rows: LiveTrain[], count: number): LiveTrain[] {
  return [...rows]
    .sort((a, b) => {
      if (a.entries !== b.entries) return b.entries - a.entries;
      if (a.rank === null || b.rank === null)
        return (a.rank === null ? 1 : 0) - (b.rank === null ? 1 : 0);
      return a.rank - b.rank;
    })
    .slice(0, count);
}
