import { Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/**
 * How far DataGolf's Live golf lags the snapshot. Outlined with a clock, so it does not read as a
 * sport's data Status pill. Nothing when the data is under 15 minutes behind or its time is unknown.
 */
function BehindBadge({ minutes }: { minutes: number | null }) {
  if (minutes === null) return null;
  return (
    <Badge
      variant="outline"
      className="font-mono"
      title={`Live golf from DataGolf is ${minutes} minutes older than this snapshot`}
    >
      <Clock aria-hidden="true" />
      behind {minutes}m
    </Badge>
  );
}

export default BehindBadge;
