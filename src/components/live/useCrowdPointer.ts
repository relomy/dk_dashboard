import { useRef, useState, type PointerEvent } from "react";
import { PIN_AREA, type CrowdPin } from "../../lib/crowdLayout";

/** A press that moves further than this is a drag, not a tap. */
const DRAG_PX = 4;
/** A tap this close to a pin's centre picks it: a 36px target on a 24px pin. */
const PIN_REACH = 18;
const PIN_CENTRE_Y = 14;

function nearestPin(pins: CrowdPin[], x: number, y: number) {
  let found: number | null = null;
  let best = PIN_REACH;
  for (const pin of pins) {
    const distance = Math.hypot(pin.x - x, PIN_CENTRE_Y - y);
    if (distance <= best) {
      best = distance;
      found = pin.vip;
    }
  }
  return found;
}

/**
 * Reading the crowd with a pointer: a drag, or a mouse hover, scrubs; a press that does not move, up
 * among the pins, picks one. The element keeps vertical scrolling with `touch-action: pan-y`.
 */
export function useCrowdPointer({
  pins,
  width,
  scrubbable,
  onPick,
}: {
  pins: CrowdPin[];
  width: number;
  scrubbable: boolean;
  onPick: (vip: number) => void;
}) {
  const [scrub, setScrub] = useState<number | null>(null);
  const press = useRef<{ x: number; y: number; dragged: boolean } | null>(null);

  const point = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(width, event.clientX - box.left)),
      y: event.clientY - box.top,
    };
  };
  const end = () => {
    press.current = null;
    setScrub(null);
  };

  return {
    scrub,
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        press.current = { ...point(event), dragged: false };
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        const { x } = point(event);
        const down = press.current;
        if (down && !down.dragged && Math.abs(x - down.x) > DRAG_PX) {
          down.dragged = true;
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }
        const hovering = !down && event.pointerType === "mouse";
        if (scrubbable && (hovering || down?.dragged)) setScrub(x);
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => {
        const down = press.current;
        press.current = null;
        if (down && !down.dragged && down.y <= PIN_AREA) {
          const vip = nearestPin(pins, down.x, down.y);
          if (vip !== null) onPick(vip);
        }
        if (event.pointerType !== "mouse") setScrub(null);
      },
      onPointerLeave: end,
      onPointerCancel: end,
    },
  };
}
