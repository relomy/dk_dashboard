import { useEffect, useState } from "react";

const CLOCK_TICK_MS = 1_000;

/** Re-samples wall time so age-based status changes without a new snapshot. */
export function useSnapshotClock(): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  return now;
}
