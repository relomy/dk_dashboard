import {
  isUserEntry,
  isUserName,
  type ResultEntry,
} from "../../lib/recentResults";
import type { Replay } from "../../lib/replay";
import type { Mark } from "./EntryMark";

/** Which avatar each entry gets: the user's own, or a VIP's from the contest's replay. */
export function markFrom(replay: Replay | null, username: string) {
  return (entry: ResultEntry): Mark => {
    if (isUserEntry(entry, username)) return { mine: true };
    const vip = replay?.vips.findIndex((v) => isUserName(entry.name, v.name));
    return vip === undefined || vip < 0 ? null : { vip };
  };
}
