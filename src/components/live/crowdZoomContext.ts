import { createContext } from "react";
import type { HeldZoom } from "../../lib/crowdZoom";

export interface CrowdZoomState {
  /** Whether the full range was asked for. */
  full: boolean;
  held: HeldZoom | null;
  setFull: (full: boolean) => void;
  setHeld: (held: HeldZoom) => void;
}

export const CrowdZoomContext = createContext<CrowdZoomState | null>(null);
