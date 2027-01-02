import type { LiveModel } from "./liveModel";
import {
  AUTO_ADVANCE_MS,
  STORAGE_KEY_PREFIX,
  SUMMARY_MS,
} from "./shiftsConfig";
import { type Digest, digestOf, reconcileSeen } from "./shiftsDigest";
import { compare, createHeldPoint } from "./shiftsComparison";
import {
  appendEntries,
  detectCompletion,
  detectCrossings,
  isStoredState,
} from "./shiftsLog";
import type { StoredState } from "./shiftsLog";
import { defaultStorage } from "./shiftsStorage";
import type { ShiftsStorage } from "./shiftsStorage";
import { acknowledgeShown, withShown, withSurfaced } from "./shiftsShown";
import type { ShiftsComparison } from "./shiftsSummary";
import type { ShiftItem } from "./shiftsTypes";
import { createVisits } from "./shiftsVisibility";

export {
  AUTO_ADVANCE_MS,
  CASH_LINE_POINTS_THRESHOLD,
  CASH_LINE_RANK_THRESHOLD,
  DISTANCE_TO_CASH_POINTS_THRESHOLD,
  DISTANCE_TO_CASH_RANK_THRESHOLD,
  HIGH_LOG_CAP,
  SUMMARY_MS,
  VISIT_SETTLE_MS,
  VIP_POINTS_THRESHOLD,
  VIP_RANK_THRESHOLD,
} from "./shiftsConfig";
export type { Digest } from "./shiftsDigest";
export { crossingsOf, endsCashing } from "./shiftsComparison";
export type { CrossingItem } from "./shiftsComparison";
export { REASON_LEAD, reasonText } from "./shiftsReason";
export type { ReasonFigures } from "./shiftsReason";
export { summaryVips } from "./shiftsSummary";
export type { ShiftsComparison, SummaryVip } from "./shiftsSummary";
export { digestOf } from "./shiftsDigest";
export type {
  CashLineMove,
  CashLineShiftItem,
  ContestShiftItem,
  CrossingPath,
  ItemCrossing,
  LineupSlotDiff,
  Move,
  ShiftItem,
  ShiftPriority,
  VipShiftItem,
} from "./shiftsTypes";

/**
 * The Shifts feed: what moved for your VIPs since the Seen mark. It works only from the interpreted Live model
 * and reads no snapshot fields of its own.
 *
 * The Live model carries no contest key and no `generated_at`, and adding them would mean new snapshot reads
 * (and removing `generated_at` from `liveUnreadAllowlist.json`). So a contest is identified by the model header
 * (name plus start time) and `snapshotAt` stands in for the snapshot's `generated_at`.
 *
 * Net VIP moves (rank, points, distance to cash) are compared against the Seen mark on each build. A visit (see
 * `createVisits`) after a short absence moves the Seen mark on only for what has been on screen (see `markShown`).
 * The Summary on a visible tab moves it all the way, while the Shifts page keeps comparing from where it stood (see
 * `showSummary`).
 */

export type { ShiftsStorage } from "./shiftsStorage";
export { passedSeenMark, readSeenMark, seenMarkState } from "./shiftsSeen";

/** Set when a visit to a live contest with a cash line follows a long absence. */
export interface AwaySummary {
  minutesAway: number;
}

export interface ShiftsFeed {
  /**
   * Records a Live model build for its sport, seeding or switching as needed; null while the followed sport has no
   * build. The same build again is ignored. Never throws.
   */
  record(model: LiveModel | null): void;
  /** Everything unseen for the last recorded sport, High priority first. */
  feed(): ShiftItem[];
  /** High priority items not yet passed to `markSurfaced`. */
  unsurfaced(): ShiftItem[];
  /** The away summary data, or null. */
  awaySummary(): AwaySummary | null;
  /**
   * The Summary's comparison: from the held starting point while one is held, else from the Seen mark. Null before
   * the first build.
   */
  comparison(): ShiftsComparison | null;
  /**
   * The tab is visible or hidden; assumed visible until told. Hidden then visible is a return: see `createVisits`.
   * A return after `AUTO_ADVANCE_MS` or more restarts the Summary's comparison from the Seen mark.
   */
  setVisible(visible: boolean): void;
  /**
   * The Summary of `sport` is on screen; call the returned function when it leaves. While the tab is visible, this
   * keeps the Seen mark as the Summary's starting point (unless one is held), then advances the Seen mark to now and
   * clears the High priority log: at once, after each build and on a return. The starting point is kept until no
   * Summary is on screen.
   */
  showSummary(sport: string): () => void;
  /**
   * The Seen mark's snapshot time, or the held starting point's; null before the feed is seeded. Read-only;
   * `subscribe` follows its moves.
   */
  seenSnapshotAt(): string | null;
  /**
   * Records that these items are on screen; ignored while the tab is hidden. A quick visit clears what was shown,
   * and keeps whatever has moved since.
   */
  markShown(ids: string[]): void;
  /** Marks High items as dismissed from the banner; the items stay in the feed. */
  markSurfaced(ids: string[]): void;
  /** Calls `listener` after the feed changes; returns the function that stops it. */
  subscribe(listener: () => void): () => void;
  /** Cancels a return still waiting for its build. The feed stays usable. */
  stop(): void;
}

export interface ShiftsFeedOptions {
  /** Defaults to `globalThis.localStorage`; null (or a storage that throws) degrades to no shifts. */
  storage?: ShiftsStorage | null;
  /** Defaults to `Date.now`. */
  now?: () => number;
}

export function createShiftsFeed(options: ShiftsFeedOptions = {}): ShiftsFeed {
  const storage =
    options.storage === undefined ? defaultStorage() : options.storage;
  const now = options.now ?? Date.now;

  function read(storageKey: string): StoredState | null {
    try {
      const raw = storage?.getItem(storageKey);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      return isStoredState(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  function write(storageKey: string, state: StoredState): void {
    try {
      storage?.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Storage can be blocked or full; the feed just stays empty.
    }
  }

  let items: ShiftItem[] = [];
  /** The comparison from the Seen mark, and the one from the starting point held while a Summary is on screen. */
  let unread: ShiftsComparison | null = null;
  const held = createHeldPoint(() => refresh());
  let away: AwaySummary | null = null;
  let currentKey: string | null = null;
  let seenAt: string | null = null;
  /** The digest the current items were built from. */
  let current: Digest | null = null;
  const readSeenAt = (): string | null =>
    held.comparison()?.from.snapshotAt ??
    (currentKey ? (read(currentKey)?.seen.snapshotAt ?? null) : null);
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  /** The sport of each Summary on screen. */
  const summaries = new Set<{ sport: string }>();
  const refresh = () => {
    seenAt = readSeenAt();
    notify();
  };

  function recordBuild(model: LiveModel, visit: boolean): void {
    items = [];
    if (visit) away = null;
    try {
      const storageKey = `${STORAGE_KEY_PREFIX}${model.sport}`;
      if (storageKey !== currentKey) {
        // Both describe the sport the feed followed before, not this one.
        away = null;
        held.drop();
        unread = null;
      }
      currentKey = storageKey;
      const stored = read(storageKey);
      const digest = digestOf(model, now());
      current = digest;
      if (!stored || stored.contestKey !== digest.contestKey) {
        // First visit, another primary contest or a corrupt value: seed both digests and drop the old state.
        write(storageKey, {
          contestKey: digest.contestKey,
          seen: digest,
          last: digest,
          log: [],
        });
        away = null;
        held.drop();
        unread = compare(model.sport, digest, digest, []);
        return;
      }
      const awayMs = Math.max(0, digest.at - stored.last.at);
      const quick = visit && awayMs < AUTO_ADVANCE_MS;
      // A quick look away: acknowledge what has been on screen, and nothing else.
      const from = quick ? acknowledgeShown(stored, digest.at) : stored;
      const seen = reconcileSeen(from.seen, digest);
      const crossed = [
        ...detectCompletion(stored.last, digest),
        ...detectCrossings(stored.last, digest),
      ];
      held.advance(digest, crossed);
      const log = appendEntries(from.log, crossed);
      unread = compare(model.sport, seen, digest, log);
      items = unread.items;
      if (quick && items.length === 0) {
        // Nothing is left unread, so the Seen mark moves all the way to now.
        write(storageKey, {
          contestKey: digest.contestKey,
          seen: digest,
          last: digest,
          log: [],
        });
        unread = compare(model.sport, digest, digest, []);
        return;
      }
      write(storageKey, { ...from, seen, last: digest, log });
      const { contestState, cashLine } = digest;
      if (
        visit &&
        awayMs >= SUMMARY_MS &&
        contestState === "live" &&
        cashLine.points !== null
      )
        away = { minutesAway: Math.floor(awayMs / 60_000) };
    } catch {
      items = [];
      away = null;
      // Recording must never break the Live view.
    }
  }

  /** Marks the Summary of `sport` seen; true when that changed anything. */
  function openSummary(sport: string): boolean {
    const key = `${STORAGE_KEY_PREFIX}${sport}`;
    if (key !== currentKey || !current) return false;
    try {
      const stored = read(key);
      if (stored?.contestKey !== current.contestKey) return false;
      // Nothing to take or to clear.
      if (
        held.comparison() &&
        !away &&
        items.length === 0 &&
        stored.log.length === 0 &&
        stored.seen.snapshotAt === stored.last.snapshotAt
      )
        return false;
      held.take(sport, stored.seen, current, stored.log);
      const seen = { ...stored.last, at: now() };
      write(key, {
        contestKey: stored.contestKey,
        seen,
        last: stored.last,
        log: [],
      });
      items = [];
      away = null;
      unread = compare(sport, seen, current, []);
      return true;
    } catch {
      // Acknowledging is best effort.
      return false;
    }
  }

  /** Opens every Summary on screen, unless the tab is hidden; true when that changed anything. */
  function openSummaries(): boolean {
    if (!visits.visible()) return false;
    let changed = false;
    for (const { sport } of summaries) {
      if (openSummary(sport)) changed = true;
    }
    return changed;
  }

  function surface(ids: string[]): void {
    try {
      const stored = currentKey ? read(currentKey) : null;
      if (!currentKey || !stored) return;
      const surfaced = withSurfaced(stored, items, ids);
      if (!surfaced) return;
      write(currentKey, surfaced.state);
      items = surfaced.items;
    } catch {
      // Surfacing is best effort; the item simply shows again.
    }
  }

  const visits = createVisits((model, visit) => {
    recordBuild(model, visit);
    openSummaries();
    refresh();
  });

  return {
    record: visits.build,
    stop: visits.stop,
    setVisible(visible) {
      if (!visits.setVisible(visible)) return;
      // A long absence drops the starting point before the Summary marks things seen again.
      const restarted = held.setPageVisible(visible, now());
      if (openSummaries() || restarted) refresh();
    },
    showSummary(sport) {
      const summary = { sport };
      summaries.add(summary);
      const release = held.hold();
      if (openSummaries()) refresh();
      return () => {
        summaries.delete(summary);
        release();
      };
    },
    feed: () => items,
    seenSnapshotAt: () => seenAt,
    comparison: () => held.comparison() ?? unread,
    unsurfaced: () =>
      items.filter((item) => item.priority === "high" && !item.surfaced),
    awaySummary: () => away,
    markShown(ids) {
      if (!visits.visible()) return;
      try {
        const stored = currentKey ? read(currentKey) : null;
        const shown = items.filter((item) => ids.includes(item.id));
        if (!currentKey || !current || shown.length === 0) return;
        if (stored?.contestKey !== current.contestKey) return;
        write(currentKey, withShown(stored, shown, current));
      } catch {
        // Best effort: an item not recorded as shown just stays unseen.
      }
    },
    markSurfaced(ids) {
      surface(ids);
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
