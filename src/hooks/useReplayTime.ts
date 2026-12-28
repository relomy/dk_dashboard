import { useCallback, useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { motionAllowed } from "../components/live/useRolling";
import { isOpen, type Replay } from "../lib/replay";
import {
  formatHistoryTimestampForUrl,
  parseHistoryTimestamp,
} from "../lib/time";

/** With the holds on its turning points, a full Sunday plays in about 20s. */
const SWEEP_MS = 12_000;
const HOLD_MS = 1_000;
/** A settled time goes in the URL after this; browsers limit how often it may be rewritten. */
const COMMIT_MS = 250;

/** The step nearest a time, or null without a usable one. */
function stepFor(replay: Replay, param: string | null): number | null {
  if (param === null) return null;
  let wanted: number;
  try {
    wanted = Date.parse(parseHistoryTimestamp(param));
  } catch {
    return null;
  }
  if (Number.isNaN(wanted)) return null;
  const off = (step: number) =>
    Math.abs(Date.parse(replay.steps[step]?.at ?? "") - wanted);
  const nearest = replay.steps.reduce(
    (best, _, step) => (off(step) < off(best) ? step : best),
    0,
  );
  // A running contest's end moves. An earlier time stays earlier, however the steps were thinned.
  const last = replay.steps.length - 1;
  return isOpen(replay) && wanted < Date.parse(replay.steps[last]?.at ?? "")
    ? Math.max(0, Math.min(nearest, last - 1))
    : nearest;
}

/**
 * The chosen moment. Null is rest: the end, with the whole slate shown, following it as updates arrive. It lives
 * in the URL as `t`, written once a drag, key press or playback settles. It is held as a time, never a step: an
 * update can thin the steps, which changes what an index means.
 */
export function useReplayTime(replay: Replay, holds: number[]) {
  const [params, setParams] = useSearchParams();
  const state: unknown = useLocation().state;
  const param = params.get("t");
  const last = replay.steps.length - 1;
  const [seen, setSeen] = useState(param);
  /** Ahead of the URL while the time is moving; undefined follows the URL. */
  const [moving, setMoving] = useState<string | null | undefined>(undefined);
  const [playing, setPlaying] = useState(false);
  const [dragging, setDragging] = useState(false);
  if (seen !== param) {
    setSeen(param);
    setMoving(undefined);
  }

  const chosen = stepFor(replay, moving === undefined ? param : moving);
  const step = chosen === null || chosen >= last ? null : chosen;

  const timeAt = (value: number) => replay.steps[value]?.at ?? "";
  const urlTime = useCallback(
    (at: string | null) =>
      at === null ? null : formatHistoryTimestampForUrl(at),
    [],
  );

  useEffect(() => {
    if (moving === undefined || playing || dragging) return;
    const commit = setTimeout(() => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          const time = urlTime(moving);
          if (time === null) next.delete("t");
          else next.set("t", time);
          return next;
        },
        { replace: true, state },
      );
    }, COMMIT_MS);
    return () => clearTimeout(commit);
  }, [moving, playing, dragging, setParams, urlTime, state]);

  const held = step !== null && holds.includes(step);
  useEffect(() => {
    if (!playing || step === null) return;
    const sweeps = motionAllowed();
    const delay =
      !sweeps || held
        ? HOLD_MS
        : Math.min(200, Math.max(75, SWEEP_MS / (last || 1)));
    const tick = setTimeout(() => {
      // Without motion it goes straight from one turning point to the next.
      const next = sweeps
        ? step + 1
        : (holds.find((hold) => hold > step) ?? last);
      if (next >= last) {
        setPlaying(false);
        setMoving(null);
      } else setMoving(replay.steps[next]?.at ?? null);
    }, delay);
    return () => clearTimeout(tick);
  }, [playing, step, held, holds, last, replay]);

  return {
    step,
    playing,
    /** Moving too fast for figures to roll. */
    busy: playing || dragging,
    /** The `t` for a link that keeps the time. */
    param: urlTime(step === null ? null : timeAt(step)),
    seek(value: number) {
      setPlaying(false);
      // The last step is rest, which the URL leaves out.
      setMoving(value >= last ? null : timeAt(Math.max(0, value)));
    },
    setDragging,
    togglePlay() {
      if (playing) {
        setPlaying(false);
        return;
      }
      if (last === 0) return;
      setMoving(timeAt(step ?? 0));
      setPlaying(true);
    },
  };
}

export type ReplayTime = ReturnType<typeof useReplayTime>;
