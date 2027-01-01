import type { LiveLineupPlayer } from "./liveModelTypes";

// Facts about one lineup player that the rows and the panel both read.

/** Holes in a round of golf. */
export const HOLES = 18;

export const isCaptain = (player: Pick<LiveLineupPlayer, "slot">) =>
  player.slot.trim().toUpperCase() === "CPT";

export const isWithdrawn = (player: LiveLineupPlayer) =>
  /^w\/?d$/i.test(player.liveGolf?.position?.trim() ?? "");

export const isFinished = (thru: string) => /^(f|18)$/i.test(thru.trim());

/** Holes played today; null for a golfer without live scoring, or withdrawn. */
export function holesPlayed(player: LiveLineupPlayer): number | null {
  const golf = player.liveGolf;
  if (!golf || isWithdrawn(player)) return null;
  if (golf.thru === null) return 0;
  if (isFinished(golf.thru)) return HOLES;
  const holes = Number.parseInt(golf.thru, 10);
  return Number.isFinite(holes) ? Math.min(HOLES, Math.max(0, holes)) : 0;
}
