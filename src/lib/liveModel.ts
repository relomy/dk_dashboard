import { normalizeContestState } from "./contestDisplay";
import type {
  LiveSnapshot,
  LiveSport as SportSnapshot,
} from "./interpretedSnapshot";
import { buildGames } from "./liveGames";
import { isGolfSport, summarizeLiveGolf } from "./liveGolf";
import type {
  LiveModelResult,
  LiveNotRenderableReason,
} from "./liveModelTypes";
import { buildPool, indexPool } from "./livePlayers";
import {
  buildFieldRemaining,
  buildNonCashing,
  buildOwnershipLeaders,
  buildStandings,
  buildThreat,
} from "./liveSections";
import { buildTrains } from "./liveTrains";
import { buildVips } from "./liveVips";
import { numberOrNull } from "./playerPool";

export type {
  GameStatus,
  LiveCashLine,
  LiveContestHeader,
  LiveCutScore,
  LiveDistanceToCash,
  LiveFieldRemaining,
  GolferLiveGolf,
  LiveGolfSummary,
  LiveLineupPlayer,
  LiveModel,
  LiveModelResult,
  LiveNonCashing,
  LiveNotRenderableReason,
  LiveOwnershipLeader,
  LiveOwnershipLeaders,
  LivePoolPlayer,
  LiveProjectedCut,
  LiveStandingsRow,
  LiveSwingPlayer,
  LiveThreat,
  LiveTrain,
  LiveTrainCloseness,
  LiveTrains,
  LiveTrainVipOverlap,
  LiveVip,
  LiveVipLeverage,
  LiveVipTrainOverlap,
  Section,
} from "./liveModelTypes";
export { gameStatusText, playsIn, type LiveGame } from "./liveGames";
export type { PlayerRef } from "./livePlayers";
export {
  classifyGameStatus,
  countedPoints,
  isSamePlayer,
  LOCKED_SLOT_DETAIL,
} from "./livePlayers";
export { slotChip, type PositionHue, type SlotChip } from "./playerCard";
export { isGolfSport };
export { largestTrains, TRAIN_NOTICE_MIN_SHARED } from "./liveTrains";

function notRenderable(reason: LiveNotRenderableReason): LiveModelResult {
  return { kind: "not-renderable", reason };
}

/** Match the configured primary contest by key, then by id. */
export function resolvePrimaryContest<
  T extends { contest_key: string; contest_id: string },
>(
  contests: T[],
  configured: NonNullable<SportSnapshot["primary_contest"]>,
): T | null {
  return (
    contests.find(
      (contest) => contest.contest_key === configured.contest_key,
    ) ??
    contests.find((contest) => contest.contest_id === configured.contest_id) ??
    null
  );
}

/** The Live model of one sport. Takes a supported snapshot only: the snapshot module's gate has already run. */
export function buildLiveModel(
  snapshot: LiveSnapshot,
  sportKey: string,
): LiveModelResult {
  const sportData = snapshot.sports[sportKey];
  if (!sportData) {
    return notRenderable({ kind: "sport-missing" });
  }
  const configured = sportData.primary_contest;
  if (!configured) {
    return notRenderable({ kind: "no-primary-contest" });
  }
  const contest = resolvePrimaryContest(sportData.contests, configured);
  if (!contest) {
    return notRenderable({ kind: "primary-contest-missing" });
  }
  const cashLine = contest.live_metrics?.cash_line;
  const standings = buildStandings(contest);
  const pool = {
    byName: indexPool(sportData.players, (player) => player.name),
    byKey: indexPool(sportData.players, (player) => player.player_key),
  };
  const trains = buildTrains(contest, pool.byName, standings, sportKey);
  const players = buildPool(sportData, contest);
  return {
    kind: "ready",
    model: {
      sport: sportKey,
      snapshotAt: snapshot.snapshot_at,
      contest: {
        id: contest.contest_id,
        name: contest.name,
        state: normalizeContestState(contest.state),
        startTime: contest.start_time || null,
        completedAt: contest.completed_at || null,
        entryFeeCents: numberOrNull(contest.entry_fee_cents),
        prizePoolCents: numberOrNull(contest.prize_pool_cents),
        positionsPaid: numberOrNull(contest.positions_paid),
        currency: contest.currency,
      },
      fieldSize: numberOrNull(contest.max_entries),
      cashLine: {
        points: numberOrNull(cashLine?.points_cutoff),
        rank: numberOrNull(cashLine?.rank_cutoff),
      },
      vips: buildVips(contest, trains, pool),
      pool: players,
      games: buildGames(sportData),
      liveGolf: summarizeLiveGolf(sportKey, {
        players: sportData.players,
        pool: players,
        liveCut: sportData.live_cut,
        snapshotAt: snapshot.snapshot_at,
      }),
      fieldOwnershipRemaining: buildFieldRemaining(contest),
      trains,
      standings,
      ownershipLeaders: buildOwnershipLeaders(contest),
      nonCashing: buildNonCashing(contest),
      threat: buildThreat(contest),
    },
  };
}
