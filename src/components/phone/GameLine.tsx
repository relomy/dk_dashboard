import { cn } from "@/lib/utils";
import type { PhoneSport } from "../../lib/phoneSports";

/** The pulsing dot of a game that is on. Stale or failed data stops it and dims it. */
export function LiveDot({
  still,
  className,
}: {
  still: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      data-testid="live-dot"
      data-still={still || undefined}
      className={cn(
        "relative mr-[7px] size-[7px] shrink-0 rounded-full bg-game-in-progress",
        still && "opacity-45",
        className,
      )}
    >
      {still ? null : (
        <span className="absolute inset-0 rounded-full bg-game-in-progress motion-safe:animate-ripple motion-reduce:hidden" />
      )}
    </span>
  );
}

/** A sport's game line and data warning. Where space is short the game text truncates, never the warning. */
export function GameLine({
  sport,
  className,
}: {
  sport: PhoneSport;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex min-w-0 items-center whitespace-nowrap text-muted-foreground",
        className,
      )}
    >
      {sport.live ? <LiveDot still={sport.warning !== null} /> : null}
      {sport.live && sport.line !== "Live" ? (
        <span className="sr-only">Live, </span>
      ) : null}
      {sport.line === null ? null : (
        <span className="truncate">{sport.line}</span>
      )}
      {sport.warning === null ? null : (
        <span
          className={cn(
            // The space before the separator is kept: a flex item would drop it.
            "shrink-0 whitespace-pre",
            sport.warning === "Stale data"
              ? "text-status-stale"
              : "text-status-error",
          )}
        >
          {sport.line === null ? null : " · "}
          {sport.warning}
        </span>
      )}
    </span>
  );
}
