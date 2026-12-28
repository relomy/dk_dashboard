import { useLayoutEffect, type RefObject } from "react";

/** How far in each edge fades. */
const LEFT = 24;
const RIGHT = 40;
/** Less than this left to scroll is nothing hidden. */
const SLACK = 4;

const within = (value: number, most: number) =>
  Math.max(0, Math.min(most, value));

/**
 * Fades each edge of a sideways strip that has more to scroll to. The fade stops short of the selected
 * item (`aria-current`), so that one is never under it.
 */
export function useEdgeFade(
  ref: RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  useLayoutEffect(() => {
    const strip = ref.current;
    if (!strip || !enabled) return;
    const fade = () => {
      const from = strip.scrollLeft;
      const to = from + strip.clientWidth;
      const tab = strip.querySelector<HTMLElement>("[aria-current]");
      const start = tab?.offsetLeft ?? 0;
      const end = start + (tab?.offsetWidth ?? 0);
      // A selected item scrolled right out of sight doesn't hold a fade back.
      const left =
        from <= SLACK ? 0 : within(end <= from ? LEFT : start - from, LEFT);
      const right =
        strip.scrollWidth - to <= SLACK
          ? 0
          : within(start >= to ? RIGHT : to - end, RIGHT);
      strip.style.maskImage =
        left || right
          ? `linear-gradient(90deg, transparent, #000 ${left}px, #000 calc(100% - ${right}px), transparent)`
          : "";
    };
    fade();
    strip.addEventListener("scroll", fade, { passive: true });
    const observer = new ResizeObserver(fade);
    observer.observe(strip);
    return () => {
      strip.removeEventListener("scroll", fade);
      observer.disconnect();
      strip.style.maskImage = "";
    };
  });
}
