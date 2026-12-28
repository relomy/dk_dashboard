// The frames of a crowd moving from one layout to the next. Pure.
import type { CrowdLayout } from "./crowdLayout";

const easeOut = (t: number) => 1 - (1 - t) ** 4;
const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share;

/**
 * The layout between `from` and `to`, each dot setting off a little after the last, or all together when
 * either asks for that.
 */
export function between(
  from: CrowdLayout,
  to: CrowdLayout,
  done: number,
): CrowdLayout {
  const together = from.together || to.together;
  // With no line to travel with, dots on their way to a new one would be on either side of it.
  if (together && from.lineX === null && to.lineX !== null) return to;
  const dots = new Map(from.dots.map((dot) => [dot.key, dot]));
  const pins = new Map(from.pins.map((pin) => [pin.vip, pin]));
  const share = easeOut(done);
  const lineX =
    to.lineX === null || from.lineX === null
      ? to.lineX
      : mix(from.lineX, to.lineX, share);
  // How far the line still is from where it ends: a newcomer rides it in, on its own side.
  const behind =
    together && lineX !== null && to.lineX !== null ? lineX - to.lineX : 0;
  // The baseline stays put while the height changes.
  const drop = to.height - from.height;
  return {
    ...to,
    // A move that starts from this frame still has to keep pace with the line.
    together,
    bandEnd: mix(from.bandEnd, to.bandEnd, share),
    lineX,
    dots: to.dots.map((dot, index) => {
      const old = dots.get(dot.key);
      if (!old) return { ...dot, x: dot.x + behind };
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
      if (!old) return { ...pin, x: pin.x + behind, dotX: pin.dotX + behind };
      return {
        ...pin,
        x: mix(old.x, pin.x, share),
        dotX: mix(old.dotX, pin.dotX, share),
        dotY: mix(old.dotY + drop, pin.dotY, share),
      };
    }),
  };
}
