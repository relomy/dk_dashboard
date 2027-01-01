/**
 * The Contests page's rows from the latest snapshot: each sport's primary contest, which is the only
 * contest the producer puts in `sports`, when it is running, upcoming or completed, and each sport's
 * upcoming contest from `upcoming_contests`.
 */
import type { ContestItem, OwnResult, UpcomingRow } from "./contestList";
import { clock, timeUntil, upcomingDay } from "./dayWords";
import { formatPoints } from "./format";
import { upcomingOf, upcomingSports, type UpcomingContest } from "./liveDay";
import type { LiveModel, LiveVip } from "./liveModel";
import { buildPhoneSports } from "./phoneSports";
import { isUserName } from "./recentResults";
import { isSnapshotOld } from "./snapshotStatus";
import type { Snapshot } from "./types";

const KINDS = {
  live: "running",
  upcoming: "upcoming",
  completed: "finished",
} as const;

/** Points from the cash line: the producer's own figure, else the difference; null when unknown. */
function marginOf(vip: LiveVip, line: number | null): number | null {
  return (
    vip.distanceToCash.points ??
    (vip.points === null || line === null ? null : vip.points - line)
  );
}

/** The user's best-ranked entry, found among the standings and the VIP lineups; null when in neither. */
function ownResult(model: LiveModel, username: string): OwnResult | null {
  const standings =
    model.standings.availability === "available" ? model.standings.data : [];
  const mine = [...standings, ...model.vips]
    .filter((row) => row.name !== null && isUserName(row.name, username))
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
  const best = mine[0];
  if (!best) return null;
  const line = model.cashLine.points;
  let distance: OwnResult["distance"] = null;
  if (line !== null && best.points !== null) {
    const diff = Math.round((best.points - line) * 100) / 100;
    const short = formatPoints(-diff);
    if (diff === 0) distance = { kind: "on", label: "On the cash line" };
    else if (diff > 0)
      distance = {
        kind: "above",
        label: `${formatPoints(diff)} above cash line`,
      };
    else
      distance = {
        kind: "below",
        label:
          model.contest.state === "completed"
            ? `Missed by ${short}`
            : `${short} below cash line`,
      };
  }
  return {
    rankLabel: best.rank === null ? null : String(best.rank),
    // The producer gives only the contest's maximum entries, which the real field can be under.
    fieldSize: null,
    distance,
    position: null,
  };
}

const vipCount = (count: number, more = false) =>
  `${count}${more ? "+" : ""} ${count === 1 && !more ? "VIP" : "VIPs"}`;

/** What is known of who is in: nothing before a check, and no "none" or exact count from part of a list. */
function enteredVips(entry: UpcomingContest): string | null {
  const { vips, vips_checked_at: checkedAt, vips_complete: complete } = entry;
  if (!checkedAt) return null;
  if (vips.length === 0) return complete ? "No VIPs yet" : null;
  return vipCount(vips.length, !complete);
}

/** The parts of an upcoming contest's row that come from its start time and the feed's freshness. */
function awaited(
  startTime: string | null,
  now: number,
  vips: string | null,
  warning: string | null,
): { upcoming: UpcomingRow; progress: ContestItem["progress"] } {
  let time: string | null = null;
  let note: string | null = null;
  let waiting: string | null = null;
  // Neither the contract nor the dashboard checks that a start time reads as a date.
  if (!startTime || Number.isNaN(Date.parse(startTime))) {
    waiting = "Start time unknown";
  } else {
    time = clock(new Date(startTime));
    const until = timeUntil(startTime, now);
    const day = upcomingDay(startTime, now);
    if (until === null) {
      note = "started";
      waiting = "Waiting for first scores";
    } else note = day === "Today" ? `in ${until}` : day;
  }
  return {
    upcoming: { vips, time, note },
    progress: {
      line: [waiting, warning].filter(Boolean).join(" · "),
      stale: warning !== null,
    },
  };
}

export function snapshotContests(
  snapshot: Snapshot,
  now: number,
  modelFor: (sport: string) => LiveModel | null,
  username: string | null,
): ContestItem[] {
  // The feed publishes every run while a contest is ahead, so an old snapshot means it stalled.
  const old = isSnapshotOld(snapshot.snapshot_at, now) ? "Stale data" : null;
  const next = upcomingSports(snapshot, now).flatMap((sport): ContestItem[] => {
    const entry = upcomingOf(snapshot, sport, now);
    if (!entry) return [];
    return [
      {
        contestId: entry.contest_id,
        sport: sport.toLowerCase(),
        name: entry.name,
        startTime: entry.start_time,
        kind: "upcoming",
        margins: null,
        stopsEarly: false,
        target: "live",
        inResults: false,
        // The feed says nothing about the user's own entries before the start.
        mine: null,
        ...awaited(entry.start_time, now, enteredVips(entry), old),
      },
    ];
  });
  const primary = buildPhoneSports(snapshot, now, modelFor).flatMap(
    (sport): ContestItem[] => {
      const model = modelFor(sport.key);
      const state = model?.contest.state;
      if (
        !model ||
        (state !== "live" && state !== "upcoming" && state !== "completed")
      )
        return [];
      const kind = KINDS[state];
      const { startTime } = model.contest;
      const line = model.cashLine.points;
      const item: ContestItem = {
        contestId: model.contest.id,
        sport: sport.key.toLowerCase(),
        name: model.contest.name,
        startTime,
        kind,
        margins: null,
        stopsEarly: false,
        target: "live",
        inResults: false,
        progress: null,
        mine: null,
      };
      if (kind === "upcoming") {
        const vips = model.vips.length > 0 ? vipCount(model.vips.length) : null;
        // Here the sport's own warning is about this contest.
        const warning = sport.warning ?? old;
        return [{ ...item, ...awaited(startTime, now, vips, warning) }];
      }
      return [
        {
          ...item,
          margins: model.vips.map((vip) => marginOf(vip, line)),
          progress:
            kind === "running"
              ? {
                  line: [sport.line, sport.warning].filter(Boolean).join(" · "),
                  stale: sport.warning !== null,
                }
              : null,
          mine: username === null ? null : ownResult(model, username),
        },
      ];
    },
  );
  return [...primary, ...next];
}
