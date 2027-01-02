import { formatPoints } from "./format";
import { ownFigure, POINTS_CAPS, type LineupRow } from "./lineupRows";
import { signedMargin } from "./panel";
import { slotChip } from "./playerCard";
import { baseSport } from "./sport";
import type {
  Replay,
  ReplayPlayer,
  ReplayPlayerStatus,
  ReplaySlot,
  ReplayVip,
} from "./replay";
import { timeLabel } from "./replayView";

// A VIP's lineup as it stood at one step, in the shape the app's lineup rows draw.

const RECENT_MS = 15 * 60_000;
const DEFAULT_CAP = 60;

const DOT: Record<ReplayPlayerStatus, LineupRow["statDot"]> = {
  upcoming: "pre-game",
  live: "in-progress",
  final: undefined,
};

/** The step 15 minutes before this one, with no missing snapshots between them. */
function recentStep(replay: Replay, step: number): number | null {
  const now = Date.parse(replay.steps[step]?.at ?? "");
  for (let i = step; i > 0; i -= 1) {
    if (replay.steps[i]?.gapBefore) return null;
    const age = now - Date.parse(replay.steps[i - 1]?.at ?? "");
    // Snapshot times drift by a few seconds, so a minute of slack.
    if (age >= RECENT_MS - 60_000)
      return age <= RECENT_MS + 120_000 ? i - 1 : null;
  }
  return null;
}

function statOf(
  replay: Replay,
  player: ReplayPlayer,
  status: ReplayPlayerStatus | null,
): string {
  const team = player.team ?? "";
  if (status === "final") return [team, "final"].filter(Boolean).join(", ");
  if (status !== "upcoming" || player.gameStart === null) return team;
  return [team, timeLabel(replay, player.gameStart)].filter(Boolean).join(", ");
}

interface Scored {
  player: ReplayPlayer;
  status: ReplayPlayerStatus | null;
  points: number | null;
  multiplier: number;
}

function scoredAt(
  player: ReplayPlayer,
  step: number,
  multiplier: number,
): Scored {
  const status = player.status[step] ?? null;
  const raw = player.points[step] ?? null;
  return {
    player,
    status,
    multiplier,
    points: raw === null || status === "upcoming" ? null : raw * multiplier,
  };
}

const SHARED = {
  team: null,
  matchup: null,
  place: undefined,
  valueIcon: null,
  fuzzyMatch: null,
  value: "",
  noValue: true,
  valueTier: null,
  holes: null,
  detail: [],
} satisfies Partial<LineupRow>;

function lockedRow(replay: Replay, slot: ReplaySlot, id: string): LineupRow {
  return {
    ...SHARED,
    id,
    locked: true,
    chip: slotChip(baseSport(replay.sport), slot.slot),
    name: "Locked",
    captain: false,
    points: "",
    pointsScale: 0,
    stat: "",
    own: null,
    ownPct: null,
    bar: null,
    dimmed: true,
    sortPoints: null,
  };
}

/** A rostered player at one step. `since` is the step 15 minutes earlier, `scale` the top score. */
function playerRow(
  replay: Replay,
  { player, status, points, multiplier }: Scored,
  at: {
    slot: string;
    id: string;
    step: number;
    since: number | null;
    scale: number;
  },
): LineupRow {
  const sport = baseSport(replay.sport);
  const cap = POINTS_CAPS[sport] ?? DEFAULT_CAP;
  const waiting = status === "upcoming";
  const earlier = at.since === null ? null : (player.points[at.since] ?? null);
  const now = player.points[at.step] ?? null;
  const gain =
    status !== "live" || earlier === null || now === null
      ? 0
      : (now - earlier) * multiplier;
  return {
    ...SHARED,
    id: at.id,
    locked: false,
    chip: slotChip(sport, at.slot),
    name: player.name,
    captain: multiplier > 1,
    points: waiting ? "–" : points === null ? null : formatPoints(points),
    pointsScale: Math.min(1, Math.max(0, (points ?? 0) / cap)),
    stat: statOf(replay, player, status),
    statDot: status === null ? undefined : DOT[status],
    statGain: gain > 0.005 ? `${signedMargin(gain)} in 15m` : undefined,
    own: ownFigure(player.ownershipPct),
    ownPct: player.ownershipPct,
    bar: {
      points: at.scale > 0 ? Math.max(0, points ?? 0) / at.scale : 0,
      projection: 0,
    },
    dimmed: waiting,
    sortPoints: points,
  };
}

/** Rows highest first, those yet to score after them, hidden slots last. */
export function replayLineup(
  replay: Replay,
  vip: ReplayVip,
  step: number,
): LineupRow[] {
  const slots =
    vip.lineups.filter((lineup) => lineup.fromStep <= step).at(-1)?.slots ?? [];
  const scored = slots.map((slot) => {
    const player =
      slot.playerKey === null ? undefined : replay.players[slot.playerKey];
    return {
      slot,
      found: player ? scoredAt(player, step, slot.multiplier) : null,
    };
  });
  const scale = Math.max(0, ...scored.map(({ found }) => found?.points ?? 0));
  const since = recentStep(replay, step);
  return scored
    .map(({ slot, found }, index): LineupRow => {
      const id = `${slot.playerKey ?? "locked"}-${index}`;
      if (!found) return lockedRow(replay, slot, id);
      return playerRow(replay, found, {
        slot: slot.slot,
        id,
        step,
        since,
        scale,
      });
    })
    .sort(
      (a, b) =>
        Number(a.locked) - Number(b.locked) ||
        (b.sortPoints ?? -Infinity) - (a.sortPoints ?? -Infinity),
    );
}
