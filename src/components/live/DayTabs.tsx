import { Link, useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import { finalDay, timeUntil, upcomingDay } from "../../lib/dayWords";
import { SLATE_PARAM, type DayTab, type LiveDay } from "../../lib/liveDay";

/** Today beside the last contest. Switching replaces the history entry: it is one page. */
export function DayTabs({ day, now }: { day: LiveDay; now: number }) {
  const [params] = useSearchParams();
  const { upcoming, contest, shows } = day;
  if (!upcoming || !contest) return null;
  const until = timeUntil(upcoming.start_time, now);
  const final = contest.state === "completed";
  const tabs: Array<{ tab: DayTab; label: string; sub: string }> = [
    {
      tab: "today",
      label: upcomingDay(upcoming.start_time, now),
      sub: until ? `Starts in ${until}` : "Started",
    },
    {
      tab: "contest",
      label: final ? finalDay(contest.startTime, now) : "Earlier",
      sub: final ? "Final" : "Still running",
    },
  ];
  return (
    <nav
      aria-label="Contests"
      className="flex h-(--day-tabs-height) items-center border-b px-3"
    >
      <div className="mx-auto grid w-full max-w-md grid-cols-2 gap-1 rounded-xl bg-card p-1">
        {tabs.map(({ tab, label, sub }) => {
          const next = new URLSearchParams(params);
          next.set(SLATE_PARAM, tab);
          return (
            <Link
              key={tab}
              to={{ search: next.toString() }}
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
