/**
 * The Contests page's rows from the latest snapshot: each sport's primary contest, which is the only
 * contest the producer puts in one, when it is running, upcoming or completed.
 */
import type { ContestItem, OwnResult } from "./contestList";
import { formatPoints } from "./format";
import type { LiveModel, LiveVip } from "./liveModel";
import { buildPhoneSports } from "./phoneSports";
import { isUserName } from "./recentResults";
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

export function snapshotContests(
  snapshot: Snapshot,
  now: number,
  modelFor: (sport: string) => LiveModel | null,
  username: string | null,
): ContestItem[] {
  return buildPhoneSports(snapshot, now, modelFor).flatMap((sport) => {
    const model = modelFor(sport.key);
    const state = model?.contest.state;
    if (
      !model ||
      (state !== "live" && state !== "upcoming" && state !== "completed")
    )
      return [];
    const kind = KINDS[state];
    const line = model.cashLine.points;
    return [
      {
        contestId: model.contest.id,
        sport: sport.key.toLowerCase(),
        name: model.contest.name,
        startTime: model.contest.startTime,
        kind,
        margins: model.vips.map((vip) =>
          kind === "upcoming" ? null : marginOf(vip, line),
        ),
        stopsEarly: false,
        target: "live" as const,
        inResults: false,
        // An upcoming contest's line says when it starts.
        progress:
          kind !== "finished"
            ? {
                line: [sport.line, sport.warning].filter(Boolean).join(" · "),
                stale: sport.warning !== null,
              }
            : null,
        mine: username === null ? null : ownResult(model, username),
      },
    ];
  });
}
