import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CrowdLayout } from "../../lib/crowdLayout";
import { between } from "../../lib/crowdMotion";
import { drawCrowd, type CrowdPaint } from "./crowdCanvas";
import { motionAllowed } from "./useRolling";

const MOVE_MS = 750;
/** The width to lay out for where the element cannot be measured (a test DOM). */
const UNMEASURED_WIDTH = 328;

/** The element's width, kept current. */
export function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(UNMEASURED_WIDTH);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth || UNMEASURED_WIDTH);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Puts each pin, a sibling of the canvas, over its stem. */
function placePins(canvas: HTMLCanvasElement, { pins }: CrowdLayout) {
  for (const { vip, x } of pins) {
    const pin = canvas.parentElement?.querySelector<HTMLElement>(
      `[data-pin="${vip}"]`,
    );
    if (pin) pin.style.transform = `translateX(${x}px)`;
  }
}

/**
 * Keeps the canvas and its pins showing `paint`. A new layout at the same width moves there from the one on screen,
 * unless the user asks for reduced motion.
 */
export function useCrowdCanvas({
  layout,
  lit,
  selectedVip,
  scrub,
}: CrowdPaint) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef<CrowdLayout | null>(null);
  const moving = useRef(false);
  const latest = useRef<CrowdPaint>({ layout, lit, selectedVip, scrub });

  useEffect(() => {
    latest.current = { layout, lit, selectedVip, scrub };
    const element = canvas.current;
    if (element && !moving.current && shown.current === layout)
      drawCrowd(element, latest.current);
  }, [layout, lit, selectedVip, scrub]);

  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const from = shown.current;
    const paint = (next: CrowdLayout) => {
      shown.current = next;
      placePins(element, next);
      drawCrowd(element, { ...latest.current, layout: next });
    };
    latest.current = { ...latest.current, layout };
    if (!from || from.width !== layout.width || !motionAllowed()) {
      paint(layout);
      return;
    }
    let frame = 0;
    const started = performance.now();
    moving.current = true;
    const step = (time: number) => {
      const done = Math.min(1, Math.max(0, (time - started) / MOVE_MS));
      if (done < 1) {
        paint(between(from, layout, done));
        frame = requestAnimationFrame(step);
      } else {
        moving.current = false;
        paint(layout);
      }
    };
    step(started);
    return () => {
      cancelAnimationFrame(frame);
      moving.current = false;
    };
  }, [layout]);

  return canvas;
}
