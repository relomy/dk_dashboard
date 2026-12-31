import { buildLiveModel } from "./liveModel";
import {
  isSupportedSnapshot,
  snapshotProvenance,
  type LiveSnapshot,
} from "./interpretedSnapshot";
import allowlist from "./liveUnreadAllowlist.json";
import { leafPaths, readPaths, type UnreadAllowlist } from "./unreadPaths";

/**
 * The snapshot paths the Live view deliberately leaves unread, each with its reason. A change to
 * the list is a reviewed decision: the contract test fails on an unread path it lacks, and on an
 * entry no input leaves unread any more.
 */
export const LIVE_UNREAD_ALLOWLIST: UnreadAllowlist = allowlist;

/**
 * `upcoming_contests` is keyed by sport and read outside the Live model, so one entry covers every
 * sport: a sport with no data of its own is checked too. An empty VIP list is the same field as a
 * full one, and an empty section has no field.
 */
function anySportUpcoming(path: string): string[] {
  if (path === "upcoming_contests") return [];
  return [
    path
      .replace(/^upcoming_contests\.[^.]+/, "upcoming_contests.*")
      .replace(/^(upcoming_contests\.\*\.vips)$/, "$1[]"),
  ];
}

/**
 * The paths a snapshot emits for one sport that building its Live model never reads (#42).
 * "Read" means read by `buildLiveModel` while it runs: the Live view's components and presentation
 * helpers (`groupSwing` and the like) see only the model, never the snapshot.
 *
 * Takes a supported snapshot as the snapshot module interprets it, which carries the raw provenance.
 * Only the snapshot's top-level fields and the sport's own feed count; other sports are their own
 * Live views. The sport key is written `*` (`sports.*.players[].salary`), so one path covers every sport.
 */
export function liveUnreadPaths(
  snapshot: LiveSnapshot,
  sport: string,
): string[] {
  const provenance = snapshotProvenance(snapshot);
  if (!provenance) {
    throw new Error(
      "liveUnreadPaths needs a snapshot interpreted by the snapshot module (interpretSnapshot); got a raw object",
    );
  }
  const original = provenance.raw as typeof snapshot;
  const scoped = { ...snapshot, sports: { [sport]: snapshot.sports[sport] } };
  const rawScoped = {
    ...original,
    sports: { [sport]: original.sports[sport] },
  };
  // Not a leftover version gate: this call marks `schema_version` as read for the unread-path detector.
  const reads = readPaths(
    scoped,
    (feed) => (isSupportedSnapshot(feed) ? buildLiveModel(feed, sport) : null),
    true,
  );
  const consumed = new Set(
    [...reads].map((path) =>
      provenance.origins.has(path) ? provenance.origins.get(path) : path,
    ),
  );
  const collapse = (path: string) => path.replace(/\[\d+\]/g, "[]");
  const collapsedReads = new Set(
    [...consumed]
      .filter((path): path is string => typeof path === "string")
      .map(collapse),
  );
  // Compatibility sources are judged per row; ordinary fields retain the detector's established
  // per-field semantics (e.g. a cashing fallback or a locked player's name is conditional).
  const unread = new Set(
    [...leafPaths(rawScoped, true)]
      .filter((path) =>
        /\.vip_lineups\[\d+\]\.(points|pts|rank|pmr)$/.test(path)
          ? !consumed.has(path)
          : !collapsedReads.has(collapse(path)),
      )
      .map(collapse),
  );
  const prefix = `sports.${sport}`;
  return [...new Set([...unread].flatMap(anySportUpcoming))]
    .map((path) =>
      path === prefix || path.startsWith(`${prefix}.`)
        ? `sports.*${path.slice(prefix.length)}`
        : path,
    )
    .sort();
}
