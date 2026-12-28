import { useSyncExternalStore } from "react";
import { Bell } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { useShiftsFeed } from "../../hooks/useShiftsFeed";
import { crossingsOf, type ShiftsFeed } from "../../lib/shifts";

/**
 * The top bar's way into the Shifts page for `sport`, counting unread cash crossings on a neutral badge (a crossing
 * into cashing is good news, so no red). Renders nothing without a feed (outside the shell) or without a sport to
 * link to.
 */
function ShiftsEntry({ sport }: { sport: string | null }) {
  const feed = useShiftsFeed();
  if (!feed || !sport) return null;
  return <ShiftsEntryLink feed={feed} sport={sport} />;
}

function ShiftsEntryLink({ feed, sport }: { feed: ShiftsFeed; sport: string }) {
  const count = useSyncExternalStore(
    feed.subscribe,
    () => crossingsOf(feed.feed()).length,
  );
  const counted = `${count || "no"} unread cash crossing${count === 1 ? "" : "s"}`;
  return (
    <Link
      to={`/shifts/${sport}`}
      aria-label={`Shifts, ${counted}`}
      className="flex shrink-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-muted-foreground hover:text-foreground max-md:h-11 max-md:min-w-11 max-md:justify-center max-md:gap-0.5 max-md:px-0"
    >
      <Bell aria-hidden="true" className="size-4 max-md:size-5" />
      <span aria-hidden="true" className="hidden uppercase sm:inline">
        Shifts
      </span>
      {count > 0 ? (
        <Badge
          aria-hidden="true"
          data-testid="shifts-badge"
          variant="secondary"
        >
          {count}
        </Badge>
      ) : null}
    </Link>
  );
}

export default ShiftsEntry;
