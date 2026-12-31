import { useRef, useState, type PointerEvent } from "react";
import { ChevronDown } from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useHistorySheet } from "../../hooks/useHistorySheet";
import { liveModelFor } from "../../hooks/useLiveModel";
import type { LiveSnapshot } from "../../lib/interpretedSnapshot";
import {
  buildPhoneSports,
  phoneSportLabel,
  type PhoneSport,
} from "../../lib/phoneSports";
import { chosenTab, liveDay, SLATE_PARAM } from "../../lib/liveDay";
import { Sheet, SheetTrigger } from "../ui/sheet";
import { GameLine } from "./GameLine";
import { SlateProgress } from "./SlateProgress";
import { SportSheet } from "./SportSheet";

/** How far a finger travels across the name to switch sport. */
const SWIPE_PX = 36;

/** Swipe across the name: left for the next sport, right for the one before. A swipe is not a tap. */
function useSwipe(onSwipe: (step: 1 | -1) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  return {
    /** Whether the gesture that ended in this click was a swipe; asking clears it. */
    takeSwipe: () => {
      const was = swiped.current;
      swiped.current = false;
      return was;
    },
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        start.current = { x: event.clientX, y: event.clientY };
        swiped.current = false;
        event.currentTarget.setPointerCapture?.(event.pointerId);
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => {
        const from = start.current;
        start.current = null;
        if (!from) return;
        const across = event.clientX - from.x;
        if (
          Math.abs(across) < SWIPE_PX ||
          Math.abs(across) <= Math.abs(event.clientY - from.y)
        )
          return;
        swiped.current = true;
        onSwipe(across < 0 ? 1 : -1);
      },
      // The browser took the touch to scroll the page.
      onPointerCancel: () => {
        start.current = null;
      },
    },
  };
}

function Name({
  sport,
  label,
  others,
  from,
}: {
  sport: PhoneSport | null;
  label: string;
  others: number;
  /** The side a swiped-to name slides in from. */
  from: 1 | -1 | null;
}) {
  return (
    <span
      key={label}
      className={cn(
        "flex min-w-0 flex-col items-start",
        from !== null &&
          "motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300",
        from === 1 && "motion-safe:slide-in-from-right-7",
        from === -1 && "motion-safe:slide-in-from-left-7",
      )}
    >
      <span className="flex max-w-full items-center gap-[5px] text-base leading-tight font-semibold tracking-[-0.01em]">
        <span className="truncate">{label}</span>
        {others > 0 ? (
          <span className="inline-flex h-[22px] shrink-0 items-center gap-px rounded-full bg-foreground/[0.13] pr-[5px] pl-[7px] text-xs tracking-normal">
            <span aria-hidden="true">+{others}</span>
            <span className="sr-only">
              , {others} other {others === 1 ? "sport" : "sports"}
            </span>
            <ChevronDown
              aria-hidden="true"
              className="size-3.5 transition-transform group-aria-expanded:rotate-180 motion-reduce:transition-none"
            />
          </span>
        ) : (
          <ChevronDown
            aria-hidden="true"
            className="size-4 shrink-0 transition-transform group-aria-expanded:rotate-180 motion-reduce:transition-none"
          />
        )}
      </span>
      {sport && (sport.line !== null || sport.warning !== null) ? (
        <GameLine sport={sport} className="max-w-full text-xs" />
      ) : null}
    </span>
  );
}

/**
 * The bar's game line and progress belong to the contest in `sports`; on the Today tab the page is
 * about the upcoming one, so only a data warning stays.
 */
function barSport(
  sport: PhoneSport | null,
  snapshot: LiveSnapshot | undefined,
  now: number,
  path: string,
  params: URLSearchParams,
): PhoneSport | null {
  if (!sport || !snapshot || !path.startsWith("/live/")) return sport;
  const { shows } = liveDay(snapshot, sport.key, {
    now,
    link: params.get("contest"),
    tab: chosenTab(params.get(SLATE_PARAM)),
  });
  return shows === "today"
    ? { ...sport, line: null, live: false, progress: [] }
    : sport;
}

/**
 * The phone top bar's sport: its name and game line, which open the sheet of all sports and can be swiped,
 * and the slate's progress line. `current` is the page's sport; a page without one reads "DK/LIVE".
 */
export function SportSwitcher({
  snapshot,
  now,
  current,
}: {
  snapshot: LiveSnapshot | undefined;
  now: number;
  current: string | null;
}) {
  const [open, setOpen] = useHistorySheet();
  const [slide, setSlide] = useState<{ key: string; from: 1 | -1 } | null>(
    null,
  );
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [params] = useSearchParams();

  const sports = snapshot
    ? buildPhoneSports(snapshot, now, (key) => {
        const result = liveModelFor(snapshot, key);
        return result.kind === "ready" ? result.model : null;
      })
    : [];
  const key = current?.toLowerCase() ?? null;
  const sport = sports.find((item) => item.key.toLowerCase() === key) ?? null;
  // The Live view stays on the same tab; a VIP or Train belongs to one sport.
  const view = pathname.startsWith("/live/") ? params.get("view") : null;
  const hrefFor = (to: string) =>
    `/live/${to}${view ? `?${new URLSearchParams({ view }).toString()}` : ""}`;

  const { takeSwipe, handlers } = useSwipe((step) => {
    if (!sport) return;
    const next = sports[sports.indexOf(sport) + step];
    if (!next) return;
    setSlide({ key: next.key, from: step });
    void navigate(hrefFor(next.key));
  });

  const shown = barSport(sport, snapshot, now, pathname, params);

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <button
            type="button"
            {...handlers}
            onClick={(event) => {
              // A swipe's own click must not open the sheet. A touch swipe may send none, so a later
              // click from the keyboard or a screen reader, which counts no presses, still does.
              if (takeSwipe() && event.detail > 0) event.preventDefault();
            }}
            className="group flex min-h-11 min-w-0 flex-1 touch-pan-y flex-col items-start justify-center text-left select-none"
          >
            <Name
              sport={shown}
              label={current ? phoneSportLabel(current) : "DK/LIVE"}
              others={current ? sports.length - (sport ? 1 : 0) : 0}
              from={slide && slide.key === sport?.key ? slide.from : null}
            />
          </button>
        </SheetTrigger>
        <SportSheet
          sports={sports}
          current={sport?.key ?? null}
          hrefFor={hrefFor}
          onChoose={(href, event) => {
            // The page on screen: take the sheet's step off rather than add the page again.
            if (href !== `${pathname}${search}`) return;
            event.preventDefault();
            setOpen(false);
          }}
        />
      </Sheet>
      {shown ? <SlateProgress segments={shown.progress} /> : null}
    </>
  );
}
