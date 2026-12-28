import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CrowdLayout } from "../../lib/crowdLayout";
import { drawCrowd, type CrowdPaint } from "./crowdCanvas";
import { motionAllowed } from "./useRolling";

const MOVE_MS = 750;
/** The width to lay out for where the element cannot be measured (a test DOM). */
const UNMEASURED_WIDTH = 328;

const easeOut = (t: number) => 1 - (1 - t) ** 4;
const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share;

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

/**
 * The layout between `from` and `to`, each dot setting off a little after the last, or all together when
 * either is zoomed.
 */
function between(
  from: CrowdLayout,
  to: CrowdLayout,
  done: number,
): CrowdLayout {
  const dots = new Map(from.dots.map((dot) => [dot.key, dot]));
  const pins = new Map(from.pins.map((pin) => [pin.vip, pin]));
  const share = easeOut(done);
  // Zooming moves the line too, so every dot keeps pace with it and none crosses it on the way.
  const together = from.zoomed || to.zoomed;
  // The baseline stays put while the height changes.
  const drop = to.height - from.height;
  return {
    ...to,
    // A move that starts from this frame still has to keep pace with the line.
    zoomed: together,
    bandEnd: mix(from.bandEnd, to.bandEnd, share),
    lineX:
      to.lineX === null || from.lineX === null
        ? to.lineX
        : mix(from.lineX, to.lineX, share),
    dots: to.dots.map((dot, index) => {
      const old = dots.get(dot.key);
      if (!old) return dot;
      const late = together
        ? share
        : easeOut(
            Math.min(1, Math.max(0, done * 1.35 - ((index % 40) / 40) * 0.35)),
          );
      return {
        ...dot,
        x: mix(old.x, dot.x, late),
        y: mix(old.y + drop, dot.y, late),
      };
    }),
    pins: to.pins.map((pin) => {
      const old = pins.get(pin.vip);
      if (!old) return pin;
      return {
        ...pin,
        x: mix(old.x, pin.x, share),
        dotX: mix(old.dotX, pin.dotX, share),
        dotY: mix(old.dotY + drop, pin.dotY, share),
      };
    }),
  };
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
