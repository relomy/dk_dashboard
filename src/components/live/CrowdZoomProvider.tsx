import { useState, type ReactNode } from "react";
import type { HeldZoom } from "../../lib/crowdZoom";
import { CrowdZoomContext } from "./crowdZoomContext";

/**
 * The zoom's choice and range, kept across refreshes and VIP or Train switches, and dropped when the
 * sport or contest changes.
 */
export function CrowdZoomProvider({
  contestKey,
  children,
}: {
  contestKey: string;
  children: ReactNode;
}) {
  const start = { key: contestKey, full: false, held: null as HeldZoom | null };
  const [state, setState] = useState(start);
  const current = state.key === contestKey ? state : start;
  if (state !== current) setState(current);
  return (
    <CrowdZoomContext
      value={{
        full: current.full,
        held: current.held,
        setFull: (full) => setState((last) => ({ ...last, full })),
        setHeld: (held) => setState((last) => ({ ...last, held })),
      }}
    >
      {children}
    </CrowdZoomContext>
  );
}
