import { isOpen, type Replay, type ReplayVip } from "./replay";
import { marginAt } from "./replayView";

// What a live file means at one moment: whether the contest is running, and how often to look again.

const MINUTE_MS = 60_000;
/** A live file whose last step is older than this has stopped being updated. */
const RUNNING_MS = 12 * MINUTE_MS;
/** Past this age the page gives up looking; reopening it looks again. */
const GIVE_UP_MS = 60 * MINUTE_MS;

/**
 * `running` and `stopped` are a live file of an unfinished contest; `partial` is a finished replay that stops
 * before the contest ended.
 */
export type ReplayPhase = "running" | "stopped" | "final" | "partial";

const age = (replay: Replay, now: number) =>
  now - Date.parse(replay.steps.at(-1)?.at ?? "");

export function replayPhase(replay: Replay, now: number): ReplayPhase {
  if (replay.endsFinal) return "final";
  if (!replay.live) return "partial";
  return age(replay, now) < RUNNING_MS ? "running" : "stopped";
}

/** How long until the file is worth fetching again; false for never. */
export function replayRefreshMs(replay: Replay, now: number): number | false {
  if (!isOpen(replay)) return false;
  if (age(replay, now) < RUNNING_MS) return MINUTE_MS;
  return age(replay, now) <= GIVE_UP_MS ? 5 * MINUTE_MS : false;
}

/** The smallest margin the small line makes room for either side of the cash line. */
const SPARK_SPAN = 3;

/** One VIP's margin as a small line: an SVG path broken at gaps, and where the cash line lies. */
export function replaySpark(
  replay: Replay,
  vip: ReplayVip,
  width: number,
  height: number,
) {
  const times = replay.steps.map(({ at }) => Date.parse(at));
  const first = times[0] ?? 0;
  const span = (times.at(-1) ?? first) - first || 1;
  const margins = replay.steps.map((_, step) => marginAt(replay, vip, step));
  const known = margins.filter((margin) => margin !== null);
  const high = Math.max(SPARK_SPAN, ...known);
  const low = Math.min(-SPARK_SPAN, ...known);
  const y = (margin: number) =>
    2 + ((high - margin) / (high - low)) * (height - 4);
  let broken = true;
  const line = margins
    .map((margin, step) => {
      if (margin === null || replay.steps[step]?.gapBefore) broken = true;
      if (margin === null) return "";
      const x = (((times[step] ?? first) - first) / span) * width;
      const command = broken ? "M" : "L";
      broken = false;
      return `${command}${x.toFixed(1)} ${y(margin).toFixed(1)}`;
    })
    .join("");
  return { line, zero: y(0) };
}
