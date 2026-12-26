import { cn } from "@/lib/utils";
import { formatPayout } from "../lib/recentResults";

/** A payout: green when the entry won money, muted when it is zero or unknown. `zeroLabel` replaces "$0". */
function Payout({
  cents,
  zeroLabel,
  className,
}: {
  cents: number | null;
  zeroLabel?: string;
  className?: string;
}) {
  const paid = cents !== null && cents > 0;
  return (
    <span
      className={cn(paid ? "text-cashing" : "text-muted-foreground", className)}
    >
      {cents === 0 && zeroLabel ? zeroLabel : formatPayout(cents)}
    </span>
  );
}

export default Payout;
