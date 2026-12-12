import { Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { behindLabel } from "@/lib/liveGolf";

/**
 * How far DataGolf's Live golf lags the snapshot. Outlined with a clock, so it does not read as a
 * sport's data Status pill. Shown in minutes, hours or days. Nothing when there is no lag to show.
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
      behind {behindLabel(minutes)}
    </Badge>
  );
}

export default BehindBadge;
