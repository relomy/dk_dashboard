import type { Replay, ReplayVip } from "../replay";
import { crossesCash, marginAt } from "../replayView";

// What the replay GIF shows and when: who shares a line, where it pauses and how long each frame stays.

/** The whole GIF, whatever the contest. */
export const GIF_MS = 13_000;
export const OPEN_MS = 1_000;
export const FINAL_MS = 3_000;
const MAX_HOLDS = 4;
const HOLD_MS = 800;
/** Short frames at the start of a pause, so the rank rows finish moving before it rests. */
const SETTLE_FRAMES = 3;
const SETTLE_MS = 80;
/** No frame of the replay in motion is shorter than this. */
const FRAME_MS = 60;
/** How long a turning point's words stay up once the replay moves on. */
const CAPTION_MS = 900;
/** Pauses closer than this many steps would read as one. */
const HOLD_GAP = 4;
/** A new leader counts once it has led this many steps more. */
const LEAD_STAYS = 4;

/**
 * A VIP's players at a step, in no order, the Captain kept apart. A player still hidden then is
 * taken from the next lineup that shows the slot; null when one never does, so nothing is assumed.
 */
function playersAt(vip: ReplayVip, step: number): string | null {
  const begun = vip.lineups.filter(({ fromStep }) => fromStep <= step).length;
  const lineups = vip.lineups.slice(Math.max(0, begun - 1));
  const slots = lineups[0]?.slots;
  if (!slots || slots.length === 0) return null;
  const picks = slots.map(({ multiplier }, index) => {
    const key = lineups
      .map((lineup) => lineup.slots[index]?.playerKey)
      .find(Boolean);
    return key ? `${key}x${multiplier}` : null;
  });
  return picks.includes(null) ? null : picks.sort().join("|");
}

/** The VIPs, as indexes, who hold the same players at a step; each VIP is in exactly one group. */
export function lineupGroups(replay: Replay, step: number): number[][] {
  const found = new Map<string, number[]>();
  replay.vips.forEach((vip, index) => {
    const key = playersAt(vip, step) ?? `alone ${index}`;
    found.set(key, [...(found.get(key) ?? []), index]);
  });
  return [...found.values()];
}

/** The member whose line and figures stand for a group: the featured VIP, else the first. */
export const groupHead = (group: number[], featured: number | null) =>
  featured !== null && group.includes(featured) ? featured : (group[0] ?? 0);

/** A step's groups, best rank first, unranked ones last. */
export function rankedGroups(
  replay: Replay,
  groups: number[][],
  step: number,
  featured: number | null,
): number[][] {
  const rank = (group: number[]) =>
    replay.vips[groupHead(group, featured)]?.rank[step] ??
    Number.MAX_SAFE_INTEGER;
  return [...groups].sort(
    (a, b) => rank(a) - rank(b) || (a[0] ?? 0) - (b[0] ?? 0),
  );
}

/** The one group ahead of the others at a step; null with no rank, or with two level. */
export function soleLeader(
  replay: Replay,
  groups: number[][],
  step: number,
): number[] | null {
  const [first, second] = rankedGroups(replay, groups, step, null);
  const rank = (group: number[]) => replay.vips[group[0] ?? 0]?.rank[step];
  if (!first || rank(first) == null) return null;
  return second && rank(first) === rank(second) ? null : first;
}

/**
 * The steps of a VIP's line, over the stretches where it stands for its lineup, so a shared one
 * draws once. A line that parts from a shared one starts on it, and one that joins ends on it.
 */
export function lineRuns(
  replay: Replay,
  { groups, featured }: Pick<GifPlan, "groups" | "featured">,
  vip: number,
): number[][] {
  const found = replay.vips[vip];
  const heads = (step: number) =>
    groups[step]?.some((group) => groupHead(group, featured) === vip) ?? false;
  const runs: number[][] = [[]];
  replay.steps.forEach(({ gapBefore }, step) => {
    const known = found && marginAt(replay, found, step) !== null;
    if (gapBefore || !known) runs.push([]);
    if (!known) return;
    const mine = heads(step);
    if (mine || (step > 0 && heads(step - 1))) runs.at(-1)?.push(step);
    if (mine) return;
    const next = replay.steps[step + 1];
    const parts = next && !next.gapBefore && heads(step + 1);
    runs.push(parts ? [step] : []);
  });
  return runs.filter((run) => run.length > 1);
}

/** The last step before any VIP has moved off the cash line, so the GIF doesn't open on flat lines. */
function firstStep(replay: Replay): number {
  const moved = replay.steps.findIndex(
    ({ cashPoints }, step) =>
      Boolean(cashPoints) &&
      replay.vips.some((vip) => (marginAt(replay, vip, step) ?? 0) !== 0),
  );
  return Math.max(0, moved - 1);
}

/** Up to `MAX_HOLDS` of the candidates, most important first, none crowding another. */
function choose(candidates: number[], from: number, last: number): number[] {
  const chosen: number[] = [];
  for (const step of candidates) {
    if (chosen.length === MAX_HOLDS) break;
    if (step <= from || step >= last) continue;
    if (chosen.every((other) => Math.abs(other - step) >= HOLD_GAP))
      chosen.push(step);
  }
  return chosen.sort((a, b) => a - b);
}

/** Where a new lineup takes the lead among the VIPs and keeps it, the latest first. */
function leadChanges(replay: Replay, groups: number[][][]): number[] {
  const last = replay.steps.length - 1;
  /** The one VIP standing for the leading lineup; null while two lineups are level. */
  const leaders = groups.map(
    (found, step) => soleLeader(replay, found, step)?.[0] ?? null,
  );
  const changes: number[] = [];
  let leader: number | null = null;
  leaders.forEach((found, step) => {
    if (found === null || found === leader) return;
    const stays = leaders
      .slice(step + 1, step + 1 + LEAD_STAYS)
      .every((later) => later === found);
    if (!stays) return;
    if (leader !== null && step < last) changes.push(step);
    leader = found;
  });
  return changes.reverse();
}

/** A featured VIP's turning points: crossings of the cash line first, then the biggest swings. */
function swings(replay: Replay, vip: ReplayVip): number[] {
  const swing = (step: number) =>
    Math.abs(
      (marginAt(replay, vip, step) ?? 0) -
        (marginAt(replay, vip, step - 1) ?? 0),
    );
  return [...vip.turningPoints]
    .sort(
      (a, b) =>
        Number(crossesCash(b.kind)) - Number(crossesCash(a.kind)) ||
        swing(b.step) - swing(a.step),
    )
    .map(({ step }) => step);
}

export interface GifShot {
  step: number;
  /** The turning point being spoken about, if any. */
  caption: number | null;
  /** The opening frame, with the whole replay drawn faint and nothing said yet. */
  opening: boolean;
  /** At rest on the last step. */
  final: boolean;
  delayMs: number;
}

export interface GifPlan {
  featured: number | null;
  /** `lineupGroups` for every step. */
  groups: number[][][];
  /** The steps the GIF pauses on. */
  holds: number[];
  shots: GifShot[];
}

/** The steps the motion shows: evenly spread over `from`..`last - 1`, every pause among them. */
function motionSteps(
  from: number,
  last: number,
  holds: number[],
  budget: number,
): number[] {
  const span = last - from;
  const count = Math.max(1, Math.min(span, Math.floor(budget / FRAME_MS)));
  const spread = Array.from(
    { length: count },
    (_, index) => from + Math.floor((index * span) / count),
  );
  return [...new Set([...spread, ...holds])].sort((a, b) => a - b);
}

/** Splits a duration into frames of whole hundredths of a second, which is all a GIF can say. */
function share(total: number, frames: number): number[] {
  const at = (index: number) => Math.round((index * total) / frames / 10) * 10;
  return Array.from(
    { length: frames },
    (_, index) => at(index + 1) - at(index),
  );
}

/** `featured` is a VIP's index; null shows everyone as equals. */
export function gifPlan(replay: Replay, featured: number | null): GifPlan {
  const last = replay.steps.length - 1;
  const from = firstStep(replay);
  const groups = replay.steps.map((_, step) => lineupGroups(replay, step));
  const vip = featured === null ? undefined : replay.vips[featured];
  const holds = choose(
    vip ? swings(replay, vip) : leadChanges(replay, groups),
    from,
    last,
  );
  const budget = GIF_MS - OPEN_MS - FINAL_MS - holds.length * HOLD_MS;
  const steps = motionSteps(from, last, holds, budget);
  const moving = steps.filter((step) => !holds.includes(step));
  const delays = share(budget, Math.max(1, moving.length));

  const shot = (
    step: number,
    delayMs: number,
    caption: number | null = null,
  ): GifShot => ({ step, caption, delayMs, opening: false, final: false });
  const paused = (step: number, total: number, caption: number | null) => [
    ...Array.from({ length: SETTLE_FRAMES }, () =>
      shot(step, SETTLE_MS, caption),
    ),
    shot(step, total - SETTLE_FRAMES * SETTLE_MS, caption),
  ];

  const shots: GifShot[] = [{ ...shot(from, OPEN_MS), opening: true }];
  let spoken: { step: number; left: number } | null = null;
  let next = 0;
  for (const step of steps) {
    if (holds.includes(step)) {
      shots.push(...paused(step, HOLD_MS, step));
      spoken = { step, left: CAPTION_MS };
      continue;
    }
    const delayMs = delays[next] ?? 0;
    next += 1;
    shots.push(
      shot(step, delayMs, spoken && spoken.left > 0 ? spoken.step : null),
    );
    if (spoken) spoken.left -= delayMs;
  }
  // With nothing to move through, the time goes to the opening.
  const opening = shots[0];
  if (opening && moving.length === 0) opening.delayMs += budget;
  const rest = paused(last, FINAL_MS, null);
  for (const item of rest) item.final = true;
  shots.push(...rest);
  return { featured, groups, holds, shots };
}
