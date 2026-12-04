import { useEffect, useState } from "react";

/** Re-samples wall time so age-based status changes without a new snapshot. */
export function useSnapshotClock(): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  return now;
}
