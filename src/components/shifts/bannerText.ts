import type { LiveModel } from "../../lib/liveModel";
import { endsCashing, type CrossingItem } from "../../lib/shifts";
import { vipIdentity } from "./shiftText";

/** Each crossing as the banner draws it: who, and the side of the line they ended on. */
export const sidesOf = (
  model: LiveModel,
  crossings: CrossingItem[],
  username: string | undefined,
) =>
  crossings.map(({ vipKey, crossing }) => ({
    key: vipKey,
    ...vipIdentity(model, vipKey, username),
    cashing: endsCashing(crossing.path),
  }));

/** The row's accessible name: every crossing, whatever the row has room to draw. */
export function crossingsInWords(
  model: LiveModel,
  crossings: CrossingItem[],
  username: string | undefined,
): string {
  return sidesOf(model, crossings, username)
    .map(({ name, cashing }) => `${name} ${cashing ? "in" : "out"}`)
    .join(", ");
}
