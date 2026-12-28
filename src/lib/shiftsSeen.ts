import { STORAGE_KEY_PREFIX } from "./shiftsConfig";
import { isStoredState } from "./shiftsLog";
import { defaultStorage, type ShiftsStorage } from "./shiftsStorage";

const sameTime = (a: string, b: string) =>
  a === b || Date.parse(a) === Date.parse(b);

/**
 * The Seen mark's snapshot time for one contest, read from storage and never written: null when the feed holds
 * none for it. The feed knows a contest by name and start time (see `createShiftsFeed`).
 */
export function readSeenMark(
  sport: string,
  contest: { name: string; startTime: string | null },
  storage: ShiftsStorage | null = defaultStorage(),
): string | null {
  try {
    const raw = storage?.getItem(`${STORAGE_KEY_PREFIX}${sport}`);
    if (!raw) return null;
    const stored: unknown = JSON.parse(raw);
    if (!isStoredState(stored)) return null;
    const cut = stored.contestKey.lastIndexOf("|");
    return stored.contestKey.slice(0, cut) === contest.name &&
      sameTime(stored.contestKey.slice(cut + 1), contest.startTime ?? "")
      ? stored.seen.snapshotAt
      : null;
  } catch {
    return null;
  }
}

/**
 * The router state a Shifts link hands the replay: the Seen mark as Shifts held it. Opening the Summary moves the
 * stored mark to now, so the replay opened from there would otherwise mark the present.
 */
export function seenMarkState(seenAt: string) {
  return { shiftsSeenAt: seenAt };
}

/** The mark a `seenMarkState` carries; null for any other state. */
export function passedSeenMark(state: unknown): string | null {
  const seenAt = (state as { shiftsSeenAt?: unknown } | null)?.shiftsSeenAt;
  return typeof seenAt === "string" && !Number.isNaN(Date.parse(seenAt))
    ? seenAt
    : null;
}
