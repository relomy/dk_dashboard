import { useEffect, useState } from "react";

/** Smaller movements are a finger resting, not a direction. */
const MOVED_PX = 6;
/** Above this the page counts as at its top. */
const TOP_PX = 60;

/** Where the page is, ignoring the rubber band past either end. */
function scrollPosition(): number {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const y = Math.max(window.scrollY, 0);
  return max > 0 ? Math.min(y, max) : y;
}

/**
 * True after the page is scrolled down, false again once it is scrolled up or is at the top. A change of
 * `resetKey` starts over.
 */
export function useShrinkOnScroll(resetKey: string): boolean {
  const [state, setState] = useState({ key: resetKey, shrunk: false });
  if (state.key !== resetKey) setState({ key: resetKey, shrunk: false });

  useEffect(() => {
    let last = scrollPosition();
    const onScroll = () => {
      const y = scrollPosition();
      const moved = y - last;
      if (y > TOP_PX && Math.abs(moved) < MOVED_PX) return;
      last = y;
      setState({ key: resetKey, shrunk: moved > 0 && y > TOP_PX });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [resetKey]);

  return state.key === resetKey && state.shrunk;
}
