import type { LiveModel } from "./liveModel";
import { AUTO_ADVANCE_MS, SUMMARY_MS } from "./shiftsConfig";
import { type Digest, digestOf, reconcileSeen } from "./shiftsDigest";
import { compare, createHeldPoint } from "./shiftsComparison";
import {
  appendEntries,
  detectCompletion,
  detectCrossings,
  isStoredState,
} from "./shiftsLog";
import type { LogEntry, StoredState } from "./shiftsLog";
import { acknowledgeShown, withShown } from "./shiftsShown";
import type { ShiftsComparison } from "./shiftsSummary";
import type { ShiftItem } from "./shiftsTypes";

export {
  AUTO_ADVANCE_MS,
  CASH_LINE_POINTS_THRESHOLD,
  CASH_LINE_RANK_THRESHOLD,
  DISTANCE_TO_CASH_POINTS_THRESHOLD,
  DISTANCE_TO_CASH_RANK_THRESHOLD,
  HIGH_LOG_CAP,
  SUMMARY_MS,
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
export { diffDigests } from "./shiftsDiff";
export { buildTimeline, isGapMarker } from "./shiftsTimeline";
export type {
  GapReason,
  RangeNote,
  Timeline,
  TimelineEntry,
  TimelineGapEntry,
  TimelineGapMarker,
  TimelineInput,
  TimelineOptions,
  TimelineReach,
  TimelineStep,
} from "./shiftsTimeline";
export type {
  CashLineMove,
  CashLineShiftItem,
  ContestShiftItem,
  CrossingPath,
  FinalStanding,
  ItemCrossing,
  LineupSlotDiff,
  Move,
  ShiftItem,
  ShiftPart,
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
 * Net VIP moves (rank, points, distance to cash) are compared against the Seen mark on each build. A visit after a
 * short absence moves the Seen mark on only for what has been on screen (see `markShown`). Opening the Summary
 * moves it all the way (see `openSummary`), while the page keeps comparing from where it stood (see `holdPage`).
 */

/** The slice of the Web Storage API the feed uses; tests pass an in-memory stub. */
export interface ShiftsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Set when a visit to a live contest with a cash line follows a long absence. */
export interface AwaySummary {
  minutesAway: number;
}

export interface RecordOptions {
  /** True when the page is opening or the tab is returning to visible. */
  visit: boolean;
}

export interface ShiftsFeed {
  /** Records a Live model build for its sport, seeding or switching as needed. Never throws. */
  record(model: LiveModel, options: RecordOptions): void;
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
   * The Shifts page is on screen; call the returned function when it is left. The starting point `openSummary`
   * takes is kept until no page holds it.
   */
  holdPage(): () => void;
  /**
   * Report the tab being hidden or shown while the Shifts page is up. Back after `AUTO_ADVANCE_MS` or more, the
   * held starting point is dropped and the comparison restarts from the Seen mark.
   */
  setPageVisible(visible: boolean): void;
  /**
   * The Summary of `sport` is on screen: keeps the Seen mark as the Summary's starting point, unless one is held,
   * then advances the Seen mark to now and clears the High priority log. Call it only while the tab is visible.
   */
  openSummary(sport: string): void;
  /**
   * The Seen mark's snapshot time, or the held starting point's; null before the feed is seeded. Read-only;
   * `subscribe` follows its moves.
   */
  seenSnapshotAt(): string | null;
  /**
   * Records that these items are on screen. Call it only while the tab is visible. A quick visit clears what was
   * shown, and keeps whatever has moved since.
   */
  markShown(ids: string[]): void;
  /** Marks High items as dismissed from the banner; the items stay in the feed. */
  markSurfaced(ids: string[]): void;
  /** Calls `listener` after the feed changes; returns the function that stops it. */
  subscribe(listener: () => void): () => void;
}

export interface ShiftsFeedOptions {
  /** Defaults to `globalThis.localStorage`; null (or a storage that throws) degrades to no shifts. */
  storage?: ShiftsStorage | null;
  /** Defaults to `Date.now`. */
  now?: () => number;
}

const STORAGE_KEY_PREFIX = "dk_dashboard_shifts_";

function defaultStorage(): ShiftsStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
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
  /** The comparison from the Seen mark, and the one from the starting point the Shifts page holds. */
  let unread: ShiftsComparison | null = null;
  const held = createHeldPoint(() => {
    seenAt = readSeenAt();
    notify();
  });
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

  const feed: ShiftsFeed = {
    record(model, { visit }) {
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
    },
    feed: () => items,
    seenSnapshotAt: () => seenAt,
    comparison: () => held.comparison() ?? unread,
    holdPage: held.holdPage,
    setPageVisible(visible) {
      if (!held.setPageVisible(visible, now())) return;
      seenAt = readSeenAt();
      notify();
    },
    unsurfaced: () =>
      items.filter((item) => item.priority === "high" && !item.surfaced),
    awaySummary: () => away,
    openSummary(sport) {
      const key = `${STORAGE_KEY_PREFIX}${sport}`;
      if (key !== currentKey || !current) return;
      try {
        const stored = read(key);
        if (stored?.contestKey !== current.contestKey) return;
        // Nothing to take or to clear: stay quiet, so a subscriber that calls this again settles.
        if (
          held.comparison() &&
          !away &&
          items.length === 0 &&
          stored.log.length === 0 &&
          stored.seen.snapshotAt === stored.last.snapshotAt
        )
          return;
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
        seenAt = readSeenAt();
        notify();
      } catch {
        // Acknowledging is best effort.
      }
    },
    markShown(ids) {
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
      try {
        const stored = currentKey ? read(currentKey) : null;
        if (!currentKey || !stored) return;
        const vipKeys = new Set(
          items.flatMap((item) =>
            item.kind === "vip" && ids.includes(item.id) ? [item.vipKey] : [],
          ),
        );
        const isShown = (entry: LogEntry) =>
          entry.kind === "crossing"
            ? vipKeys.has(entry.vipKey)
            : ids.includes(entry.id);
        if (!stored.log.some(isShown)) return;
        const log = stored.log.map((entry) =>
          isShown(entry) ? { ...entry, surfaced: true } : entry,
        );
        write(currentKey, { ...stored, log });
        items = items.map((item) =>
          (item.kind === "vip" && vipKeys.has(item.vipKey)) ||
          (item.kind === "contest-state" && ids.includes(item.id))
            ? { ...item, surfaced: true }
            : item,
        );
      } catch {
        // Surfacing is best effort; the item simply shows again.
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  return {
    ...feed,
    record(model, options) {
      feed.record(model, options);
      seenAt = readSeenAt();
      notify();
    },
    markSurfaced(ids) {
      feed.markSurfaced(ids);
      notify();
    },
  };
}
