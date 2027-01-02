import { AUTO_ADVANCE_MS } from "./shiftsConfig";
import { type Digest, reconcileSeen } from "./shiftsDigest";
import {
  cashLineShift,
  netVipShifts,
  orderFeed,
  withCrossings,
} from "./shiftsDiff";
import { appendEntries, contestStateItems, type LogEntry } from "./shiftsLog";
import type { ShiftsComparison } from "./shiftsSummary";
import type { CrossingPath, ShiftItem, VipShiftItem } from "./shiftsTypes";

/** A VIP shift that carries a cash crossing. */
export type CrossingItem = VipShiftItem &
  Required<Pick<VipShiftItem, "crossing">>;

/** The unread cash crossings among these items, one per VIP. */
export function crossingsOf(items: ShiftItem[]): CrossingItem[] {
  return items.filter(
    (item): item is CrossingItem =>
      item.kind === "vip" && item.crossing !== undefined,
  );
}

/** The side of the line a crossing left the VIP on. */
export const endsCashing = (path: CrossingPath): boolean =>
  path === "in" || path === "out then in";

/** Everything between a starting point and a build, High first. */
export function compare(
  sport: string,
  from: Digest,
  to: Digest,
  log: LogEntry[],
): ShiftsComparison {
  return {
    sport,
    from,
    to,
    items: orderFeed([
      ...contestStateItems(log, to.snapshotAt),
      ...withCrossings(netVipShifts(from, to, from.at), from, to, log, from.at),
      ...cashLineShift(from, to, from.at),
    ]),
  };
}

/**
 * The Summary's starting point, held while a Summary is on screen: the Seen mark as it stood when the
 * Summary opened, with its own log, so later builds compare from there while the Seen mark moves on.
 */
export function createHeldPoint(onRelease: () => void) {
  let held: { log: LogEntry[]; comparison: ShiftsComparison } | null = null;
  let holders = 0;
  let hiddenAt: number | null = null;
  return {
    comparison: () => held?.comparison ?? null,
    drop() {
      held = null;
    },
    /** Keeps the current starting point, else takes this one. */
    take(sport: string, from: Digest, to: Digest, log: LogEntry[]) {
      held ??= { log, comparison: compare(sport, from, to, log) };
    },
    /** Carries the held comparison to a new build; another contest drops it. */
    advance(digest: Digest, entries: Parameters<typeof appendEntries>[1]) {
      if (!held) return;
      const { sport, from, to } = held.comparison;
      if (to.contestKey !== digest.contestKey) {
        held = null;
        return;
      }
      const log = appendEntries(held.log, entries);
      held = {
        log,
        comparison: compare(sport, reconcileSeen(from, digest), digest, log),
      };
    },
    /**
     * The tab was hidden or shown. After a long absence the starting point is dropped, so the comparison restarts
     * from the Seen mark; true when that happened.
     */
    setPageVisible(visible: boolean, at: number): boolean {
      if (!visible) {
        hiddenAt ??= at;
        return false;
      }
      const stale = hiddenAt !== null && at - hiddenAt >= AUTO_ADVANCE_MS;
      hiddenAt = null;
      if (!stale || !held) return false;
      held = null;
      return true;
    },
    hold(): () => void {
      holders += 1;
      let left = false;
      return () => {
        if (left) return;
        left = true;
        holders -= 1;
        // Deferred, so a Summary that remounts at once (as under React's StrictMode) keeps its starting point.
        queueMicrotask(() => {
          if (holders > 0 || !held) return;
          held = null;
          onRelease();
        });
      };
    },
  };
}
