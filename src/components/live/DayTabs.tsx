import { Link, useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import { finalDay, timeUntil, upcomingDay } from "../../lib/dayWords";
import { tabSearch, type DayTab, type LiveDay } from "../../lib/liveDay";
import type { ContestState } from "../../lib/types";

/** What the second tab says of its contest. Only a live one is running. */
const STATE_WORDS: Partial<Record<ContestState, string>> = {
  completed: "Final",
  live: "Still running",
  cancelled: "Cancelled",
};

/** Today beside the last contest. Switching replaces the history entry: it is one page. */
export function DayTabs({ day, now }: { day: LiveDay; now: number }) {
  const [params] = useSearchParams();
  const { upcoming, contest, shows } = day;
  if (!upcoming || !contest) return null;
  const until = timeUntil(upcoming.start_time, now);
  const tabs: Array<{ tab: DayTab; label: string; sub: string }> = [
    {
      tab: "upcoming",
      label: upcomingDay(upcoming.start_time, now),
      sub: until ? `Starts in ${until}` : "Started",
    },
    {
      tab: "current",
      label: contest.state === "live" ? "Earlier" : finalDay(contest, now),
      sub: STATE_WORDS[contest.state] ?? "Not final",
    },
  ];
  return (
    <nav
      aria-label="Contests"
      className="flex h-(--day-tabs-height) items-center border-b px-3"
    >
      <div className="mx-auto grid w-full max-w-md grid-cols-2 gap-1 rounded-xl bg-card p-1">
        {tabs.map(({ tab, label, sub }) => {
          const choice = { tab, beside: upcoming.contest_id };
          return (
            <Link
              key={tab}
              to={{ search: tabSearch(params, choice) }}
              replace
              aria-current={shows === tab ? "page" : undefined}
              className={cn(
                "flex min-h-11 flex-col items-center justify-center rounded-lg leading-tight [--focus-offset:-2px]",
                shows === tab
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="text-sm font-semibold">{label}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {sub}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
