import { Clock } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import type { SportStatus } from "../lib/types";
import { statusLabel, statusTone } from "../lib/sportStatus";
import { sportKeyLabel } from "../lib/sport";

export interface SportTab {
  sport: string;
  /** Null for a sport with only an upcoming contest: it has no data to be stale. */
  status: SportStatus | null;
  upcoming: boolean;
}

function SportTabs({
  tabs,
  currentSport,
}: {
  tabs: SportTab[];
  currentSport: string | null;
}) {
  return (
    <nav
      aria-label="Sports"
      className="-m-1 flex min-w-0 items-center gap-1 overflow-x-auto p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map(({ sport, status, upcoming }) => {
        const current = sport === currentSport;
        return (
          <Link
            key={sport}
            to={`/live/${sport}`}
            aria-current={current ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs uppercase hover:text-foreground",
              current
                ? "bg-secondary text-foreground"
                : "text-muted-foreground",
            )}
          >
            {sportKeyLabel(sport)}
            {status ? (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-block size-1.5 rounded-full",
                    statusTone[status].dot,
                  )}
                />
                <span className="sr-only">{statusLabel[status]}</span>
              </>
            ) : null}
            {upcoming ? (
              <>
                <Clock aria-hidden="true" className="size-3" />
                <span className="sr-only">, upcoming contest</span>
              </>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

export default SportTabs;
