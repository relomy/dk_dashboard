import { useLayoutEffect, useState, type RefObject } from "react";
import { DEFAULT_WIDTH } from "../lib/finish";

export interface StageMeasure {
  width: number;
  viewport: number;
  pictureTop: number;
  headlineFoot: number;
}

/** Used where nothing can be measured, as in jsdom. */
const FALLBACK = { width: DEFAULT_WIDTH, viewport: 800 };

/**
 * The sizes the finish picture is laid out from, read before the first paint. Null until then.
 * `followHeight` is off for the stacked layout, where a phone's sliding address bar changes it.
 */
export function useStageMeasure(
  stage: RefObject<HTMLElement | null>,
  headline: RefObject<HTMLElement | null>,
  followHeight: boolean,
): StageMeasure | null {
  const [measure, setMeasure] = useState<StageMeasure | null>(null);

  useLayoutEffect(() => {
    const read = () => {
      const el = stage.current;
      if (!el) return;
      const head = headline.current;
      const next: StageMeasure = {
        width: el.clientWidth || FALLBACK.width,
        viewport: window.innerHeight || FALLBACK.viewport,
        pictureTop: el.getBoundingClientRect().top + window.scrollY,
        headlineFoot: head ? (head.offsetTop || 0) + head.offsetHeight : 0,
      };
      setMeasure((was) => {
        if (!was) return next;
        const viewport =
          followHeight || was.width !== next.width
            ? next.viewport
            : was.viewport;
        const same =
          was.width === next.width &&
          was.viewport === viewport &&
          was.pictureTop === next.pictureTop &&
          was.headlineFoot === next.headlineFoot;
        return same ? was : { ...next, viewport };
      });
    };
    read();
    const observer = new ResizeObserver(read);
    for (const el of [stage.current, headline.current]) {
      if (el) observer.observe(el);
    }
    window.addEventListener("resize", read);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", read);
    };
  }, [stage, headline, followHeight]);

  return measure;
}
