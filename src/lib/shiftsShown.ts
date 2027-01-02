import { type Digest, vipsByKey, type VipDigest } from "./shiftsDigest";
import type { LogEntry, StoredState } from "./shiftsLog";
import type { ShiftItem } from "./shiftsTypes";

/**
 * The figures that have been on screen since the Seen mark, as they were when last shown. A quick return moves the
 * Seen mark on to these and no further, so anything newer stays unseen.
 */
export interface Shown {
  vips: VipDigest[];
  cashLine: Digest["cashLine"] | null;
}

/** Records that `items`, built from the `current` digest, have been on screen. */
export function withShown(
  state: StoredState,
  items: ShiftItem[],
  current: Digest,
): StoredState {
  const vipKeys = new Set(
    items.flatMap((item) => (item.kind === "vip" ? [item.vipKey] : [])),
  );
  const ids = new Set(items.map((item) => item.id));
  const vips = vipsByKey(state.shown?.vips ?? []);
  for (const [key, vip] of vipsByKey(current.vips))
    if (vipKeys.has(key)) vips.set(key, vip);
  const cashLine = items.some((item) => item.kind === "cash-line")
    ? current.cashLine
    : (state.shown?.cashLine ?? null);
  const log = state.log.map((entry): LogEntry =>
    (entry.kind === "crossing" ? vipKeys.has(entry.vipKey) : ids.has(entry.id))
      ? { ...entry, shown: true }
      : entry,
  );
  return { ...state, log, shown: { vips: [...vips.values()], cashLine } };
}

/**
 * The state with everything shown acknowledged: the Seen mark takes the shown figures and the shown log entries go.
 * `at` renews the ids of the items left over when something was cleared.
 */
export function acknowledgeShown(state: StoredState, at: number): StoredState {
  const { shown, ...rest } = state;
  if (!shown) return state;
  const vips = vipsByKey(shown.vips);
  return {
    ...rest,
    seen: {
      ...state.seen,
      at,
      cashLine: shown.cashLine ?? state.seen.cashLine,
      vips: state.seen.vips.map((vip) => vips.get(vip.key) ?? vip),
    },
    log: state.log.filter((entry) => !entry.shown),
  };
}

/**
 * The state and items with the High items among `ids` marked as dismissed from the banner; null when the log holds
 * none of them.
 */
export function withSurfaced(
  state: StoredState,
  items: ShiftItem[],
  ids: string[],
): { state: StoredState; items: ShiftItem[] } | null {
  const vipKeys = new Set(
    items.flatMap((item) =>
      item.kind === "vip" && ids.includes(item.id) ? [item.vipKey] : [],
    ),
  );
  const isSurfaced = (entry: LogEntry) =>
    entry.kind === "crossing"
      ? vipKeys.has(entry.vipKey)
      : ids.includes(entry.id);
  if (!state.log.some(isSurfaced)) return null;
  const log = state.log.map((entry) =>
    isSurfaced(entry) ? { ...entry, surfaced: true } : entry,
  );
  return {
    state: { ...state, log },
    items: items.map((item) =>
      (item.kind === "vip" && vipKeys.has(item.vipKey)) ||
      (item.kind === "contest-state" && ids.includes(item.id))
        ? { ...item, surfaced: true }
        : item,
    ),
  };
}
