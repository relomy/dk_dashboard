import { use, useLayoutEffect } from "react";
import { holdZoom, judgeable, type ZoomInput } from "../../lib/crowdZoom";
import type { CrowdSelection } from "../../lib/crowd";
import { useIsPhone } from "../../hooks/useMediaQuery";
import { CrowdZoomContext } from "./crowdZoomContext";

/** The phone's zoom for this crowd: the range to lay out, and what the button says and does. */
export function useCrowdZoom(data: ZoomInput, selection: CrowdSelection) {
  const isPhone = useIsPhone();
  const state = use(CrowdZoomContext);
  const held = isPhone && state ? holdZoom(data, selection, state.held) : null;
  // The range is worked out while rendering, so the crowd is never drawn at one it is about to leave.
  useLayoutEffect(() => {
    if (state && held && held !== state.held) state.setHeld(held);
  });
  if (!state || !held?.range || !judgeable(data))
    return { zoom: null, other: undefined, button: null };
  const { high } = held.range;
  // Counted now: an entry can drop back into range while the range holds.
  const higher = data.entries.filter((entry) => (entry.score ?? 0) > high);
  return {
    zoom: state.full ? null : held.range,
    /** The range the button switches to. */
    other: state.full ? held.range : null,
    button: {
      full: state.full,
      higher: higher.length,
      vips: higher.filter((entry) => typeof entry.vip === "number").length,
      toggle: () => state.setFull(!state.full),
    },
  };
}
