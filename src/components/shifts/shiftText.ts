import type { LiveModel } from "../../lib/liveModel";
import type { CrossingPath } from "../../lib/shifts";
import type { ContestState } from "../../lib/types";

/** Words for a VIP item's cash crossing. */
export const PATH_TEXT: Record<CrossingPath, string> = {
  in: "Moved into cashing",
  out: "Fell out of cashing",
  "in then out": "Crossed into cashing and back out",
  "out then in": "Fell out of cashing and back in",
};

/** A contest state change as a sentence without its full stop. */
export function contestStateText(state: ContestState): string {
  return state === "completed"
    ? "The contest is complete: the final standings are in"
    : `The contest is now ${state}`;
}

/**
 * "You" only for the VIP the active Profile's `username` rule matches (an exact match on the lineup's display
 * name, as the Profile matcher does); every other VIP is shown by name.
 */
export function vipName(
  model: LiveModel,
  vipKey: string,
  username: string | undefined,
): string {
  const name = model.vips.find((vip) => vip.key === vipKey)?.name ?? "VIP";
  const rule = (username ?? "").trim().toLowerCase();
  return rule && name.trim().toLowerCase() === rule ? "You" : name;
}

/** How long the user was away: minutes under an hour, else hours and the minutes left over. */
export function awayText(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  const hours = `${Math.floor(minutes / 60)} h`;
  return rest === 0 ? hours : `${hours} ${rest} min`;
}
