import { useCallback, useEffect, useState } from "react";

/** The animation's length, and a little over. */
const LASTS_MS = 1150;

let played = false;

/** Lets a test see the animation again. */
export function resetLoadAnimation(): void {
  played = false;
}

/** True while the picture should animate in: once per page load, until it ends or is stopped. */
export function useLoadAnimation(): { playing: boolean; stop: () => void } {
  const [playing, setPlaying] = useState(() => !played);
  useEffect(() => {
    played = true;
    const timer = setTimeout(() => setPlaying(false), LASTS_MS);
    return () => clearTimeout(timer);
  }, []);
  const stop = useCallback(() => setPlaying(false), []);
  return { playing, stop };
}
