import type { MouseEvent } from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { SPORT_PHASES, type PhoneSport } from "../../lib/phoneSports";
import { SheetContent, SheetTitle } from "../ui/sheet";
import { GameLine } from "./GameLine";

const HEADINGS: Record<(typeof SPORT_PHASES)[number], string> = {
  live: "Live",
  upcoming: "Upcoming",
  finished: "Finished",
  other: "Other",
};

const ROW =
  "flex min-h-[58px] items-center gap-3 px-4 py-1.5 [--focus-offset:-2px]";

/** Every sport, live first, with "All contests" at the bottom: the way to another sport or home. */
export function SportSheet({
  sports,
  current,
  hrefFor,
  allContestsHref,
  onChoose,
}: {
  sports: PhoneSport[];
  current: string | null;
  hrefFor: (sport: string) => string;
  allContestsHref: string;
  onChoose: (href: string, event: MouseEvent) => void;
}) {
  return (
    <SheetContent>
      <SheetTitle className="sr-only">Choose a sport</SheetTitle>
      {SPORT_PHASES.map((phase) => {
        const rows = sports.filter((sport) => sport.phase === phase);
        if (rows.length === 0) return null;
        return (
          <section key={phase} aria-label={HEADINGS[phase]}>
            <h3 className="mx-4 mt-3.5 mb-0.5 text-[13px] font-medium text-muted-foreground">
              {HEADINGS[phase]}
            </h3>
            {rows.map((sport) => (
              <Link
                key={sport.key}
                to={hrefFor(sport.key)}
                replace
                onClick={(event) => onChoose(hrefFor(sport.key), event)}
                aria-current={sport.key === current ? "page" : undefined}
                className={`${ROW} aria-[current=page]:bg-foreground/[0.07]`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base leading-[1.3] font-semibold">
                    {sport.label}
                  </span>
                  <GameLine sport={sport} className="text-[13px]" />
                </span>
                {sport.cashLine === null ? null : (
                  <span className="shrink-0 text-right text-[13px] text-muted-foreground">
                    {sport.cashing === null ? null : (
                      <span className="block">{sport.cashing}</span>
                    )}
                    <span className="block">{sport.cashLine}</span>
                  </span>
                )}
              </Link>
            ))}
          </section>
        );
      })}
      <Link
        to={allContestsHref}
        replace
        onClick={(event) => onChoose(allContestsHref, event)}
        className={`${ROW} mt-2 justify-between border-t text-base font-medium`}
      >
        All contests
        <ChevronRight
          aria-hidden="true"
          className="size-4.5 text-muted-foreground"
        />
      </Link>
    </SheetContent>
  );
}
