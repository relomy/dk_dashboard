import type { LiveModel } from "../../lib/liveModel";
import { isUserName, multiEntrySuffix } from "../../lib/recentResults";
import type { CrossingPath } from "../../lib/shifts";

/** Words for a VIP item's cash crossing. */
export const PATH_TEXT: Record<CrossingPath, string> = {
  in: "Moved into cashing",
  out: "Fell out of cashing",
  "in then out": "Crossed into cashing and back out",
  "out then in": "Fell out of cashing and back in",
};

/** The VIP's lineup name, as the other pages show it: what their avatar's initials come from. */
export const lineupName = (model: LiveModel, vipKey: string): string =>
  model.vips.find((vip) => vip.key === vipKey)?.name ?? "VIP";

/**
 * "You" only for a VIP whose lineup name belongs to `username`, the effective DraftKings username, keeping
 * DraftKings' "(1/2)" so two entries stay apart. Every other VIP is shown by name, as is everyone while the
 * username is not known.
 */
export function vipName(
  model: LiveModel,
  vipKey: string,
  username: string | undefined,
): string {
  const name = lineupName(model, vipKey);
  if (!username || !isUserName(name, username)) return name;
  const suffix = multiEntrySuffix(name);
  return suffix ? `You ${suffix}` : "You";
}

/** How long the user was away: minutes under an hour, else hours and the minutes left over. */
export function awayText(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  const hours = `${Math.floor(minutes / 60)} h`;
  return rest === 0 ? hours : `${hours} ${rest} min`;
}
