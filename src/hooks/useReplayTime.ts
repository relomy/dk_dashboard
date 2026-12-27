import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { motionAllowed } from "../components/live/useRolling";
import type { Replay } from "../lib/replay";
import {
  formatHistoryTimestampForUrl,
  parseHistoryTimestamp,
} from "../lib/time";

/** With the holds on its turning points, a full Sunday plays in about 20s. */
const SWEEP_MS = 12_000;
const HOLD_MS = 1_000;
/** A settled time goes in the URL after this; browsers limit how often it may be rewritten. */
const COMMIT_MS = 250;

/** The step nearest a URL time, or null without a usable one. */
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
  return replay.steps.reduce(
    (best, _, step) => (off(step) < off(best) ? step : best),
    0,
  );
}

/**
 * The chosen moment. Null is rest: the end, with the whole slate shown. It lives in the URL as `t`,
 * written once a drag, key press or playback settles.
 */
export function useReplayTime(replay: Replay, holds: number[]) {
  const [params, setParams] = useSearchParams();
  const param = params.get("t");
  const last = replay.steps.length - 1;
  const [seen, setSeen] = useState(param);
  /** Ahead of the URL while the time is moving; undefined follows the URL. */
  const [moving, setMoving] = useState<number | null | undefined>(undefined);
  const [playing, setPlaying] = useState(false);
  const [dragging, setDragging] = useState(false);
  if (seen !== param) {
    setSeen(param);
    setMoving(undefined);
  }

  const chosen = moving === undefined ? stepFor(replay, param) : moving;
  const step = chosen === null || chosen >= last ? null : chosen;

  const urlTime = useCallback(
    (value: number | null) =>
      value === null
        ? null
        : formatHistoryTimestampForUrl(replay.steps[value]?.at ?? ""),
    [replay],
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
        { replace: true },
      );
    }, COMMIT_MS);
    return () => clearTimeout(commit);
  }, [moving, playing, dragging, setParams, urlTime]);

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
      } else setMoving(next);
    }, delay);
    return () => clearTimeout(tick);
  }, [playing, step, held, holds, last]);

  return {
    step,
    playing,
    /** Moving too fast for figures to roll. */
    busy: playing || dragging,
    /** The `t` for a link that keeps the time. */
    param: urlTime(step),
    seek(value: number) {
      setPlaying(false);
      // The last step is rest, which the URL leaves out.
      setMoving(value >= last ? null : Math.max(0, value));
    },
    setDragging,
    togglePlay() {
      if (playing) {
        setPlaying(false);
        return;
      }
      if (last === 0) return;
      setMoving(step ?? 0);
      setPlaying(true);
    },
  };
}

export type ReplayTime = ReturnType<typeof useReplayTime>;
