import { useLayoutEffect, useRef } from "react";

const ROLL_MS = 650;

export const motionAllowed = () =>
  window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches ??
  false;

/**
 * Rolls an element's number from what it last showed to `value`; it jumps when motion is reduced. The
 * element must render `format(value)` as its only text: the frames in between are written over it.
 */
export function useRolling(
  value: number | null,
  format: (value: number) => string,
) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  useLayoutEffect(() => {
    const from = shown.current;
    shown.current = value;
    const text = ref.current?.firstChild;
    if (!text || value === null || from === null || !motionAllowed()) return;
    let frame = 0;
    const started = performance.now();
    const write = (time: number) => {
      const done = Math.min(1, Math.max(0, (time - started) / ROLL_MS));
      shown.current = from + (value - from) * (1 - (1 - done) ** 3);
      text.nodeValue = format(shown.current);
      if (done < 1) frame = requestAnimationFrame(write);
    };
    write(started);
    return () => cancelAnimationFrame(frame);
  }, [value, format]);
  return ref;
}
