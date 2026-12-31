import { Radar, Star, Table2, TrainFront, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useShrinkOnScroll } from "../../hooks/useShrinkOnScroll";
import type { LiveView } from "./liveView";

const TABS: Array<{ view: LiveView; label: string; icon: LucideIcon }> = [
  { view: "players", label: "Players", icon: Table2 },
  { view: "vips", label: "VIPs", icon: Star },
  { view: "trains", label: "Trains", icon: TrainFront },
  { view: "leverage", label: "Leverage", icon: Radar },
];

const EASE =
  "duration-400 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none";

/**
 * The phone's floating tab bar: one flat colour, a highlight that slides to the active tab, and icons only
 * after scrolling down. The labels stay in each link's name. Without `view` and `searchFor` every tab is
 * unavailable: the contest has no live data to show.
 */
export function PhoneTabBar({
  view,
  searchFor,
}: {
  view?: LiveView;
  searchFor?: (view: LiveView) => string;
}) {
  const shrunk = useShrinkOnScroll(view ?? "none");
  const active = TABS.findIndex((tab) => tab.view === view);
  return (
    <>
      {/* Fades the page out under the bar, no further up than the page's bottom padding. */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[calc(5.5rem+env(safe-area-inset-bottom))] bg-linear-to-b from-transparent to-background/92 to-75%"
      />
      <nav
        aria-label="Live tabs"
        data-shrunk={shrunk || undefined}
        className={cn(
          "fixed bottom-[calc(14px+env(safe-area-inset-bottom))] z-40 grid grid-cols-4 bg-secondary transition-all",
          EASE,
          shrunk
            ? "inset-x-[62px] h-[46px] rounded-[23px]"
            : "inset-x-3.5 h-13 rounded-[18px]",
        )}
      >
        <span
          aria-hidden="true"
          hidden={!view}
          className={cn(
            "absolute inset-y-1 left-0 w-1/4 px-1 transition-transform",
            EASE,
          )}
          style={{ transform: `translateX(${active * 100}%)` }}
        >
          <span
            className={cn(
              "block h-full bg-foreground/[0.11]",
              shrunk ? "rounded-[19px]" : "rounded-[14px]",
            )}
          />
        </span>
        {TABS.map(({ view: tab, label, icon: Icon }) => {
          const className = cn(
            // The bar floats on the page, so the focus ring is drawn inside.
            "relative flex min-h-11 flex-col items-center justify-center rounded-[18px] text-[11px] transition-colors [--focus-offset:-2px] motion-reduce:transition-none",
            view === tab
              ? "font-semibold text-foreground"
              : "text-muted-foreground",
            !searchFor && "opacity-45",
          );
          const content = (
            <>
              <Icon
                className={cn(
                  "size-5 transition-transform",
                  EASE,
                  view === tab && "-translate-y-px scale-[1.08]",
                  view === tab && tab === "vips" && "fill-current",
                )}
                aria-hidden="true"
              />
              <span
                className={cn(
                  "overflow-hidden leading-4 transition-all",
                  EASE,
                  shrunk ? "max-h-0 opacity-0" : "max-h-4 opacity-100",
                )}
              >
                {label}
              </span>
            </>
          );
          return searchFor ? (
            <Link
              key={tab}
              to={{ search: searchFor(tab) }}
              aria-current={view === tab ? "page" : undefined}
              className={className}
            >
              {content}
            </Link>
          ) : (
            <span
              key={tab}
              role="link"
              aria-disabled="true"
              className={className}
            >
              {content}
            </span>
          );
        })}
      </nav>
    </>
  );
}
