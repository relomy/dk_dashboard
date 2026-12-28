import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useIsPhone } from "../../hooks/useMediaQuery";
import { squareCorners, type Mood, type Tone } from "../../lib/panel";
import { PANEL_MOOD, TONE_TEXT } from "./presentation";
import { useEdgeFade } from "./useEdgeFade";

export interface FocusTab {
  key: string;
  /** The `search` the tab links to. */
  search: string;
  /** What sits left of the two lines. */
  lead?: ReactNode;
  title: ReactNode;
  word: string;
  tone: Tone;
  /** The panel's mood, which the selected tab takes. */
  mood: Mood;
}

/**
 * The phone's tabs over the panel. Up to three share the width; more scroll sideways, three and a
 * sliver showing, with the selected one centred and an edge with more beyond it faded.
 */
export function FocusTabs({
  label,
  tabs,
  activeKey,
  roomy = false,
}: {
  label: string;
  tabs: FocusTab[];
  activeKey: string;
  /** Wider scrolling tabs, for a second line longer than a margin. */
  roomy?: boolean;
}) {
  const nav = useRef<HTMLElement>(null);
  // A tab switch stays on the page, so it keeps what the page was opened with.
  const state: unknown = useLocation().state;
  const scrolls = tabs.length > 3;
  const active = tabs.findIndex((tab) => tab.key === activeKey);
  const square = squareCorners(active, tabs.length);

  useLayoutEffect(() => {
    const strip = nav.current;
    if (!strip) return;
    let width = -1;
    const centre = () => {
      // Only a new width, as on rotating, so a strip scrolled by hand is left alone.
      if (strip.clientWidth === width) return;
      width = strip.clientWidth;
      const tab = strip.querySelector<HTMLElement>("[aria-current]");
      if (tab)
        strip.scrollLeft = tab.offsetLeft - (width - tab.offsetWidth) / 2;
    };
    centre();
    const observer = new ResizeObserver(centre);
    observer.observe(strip);
    return () => observer.disconnect();
  }, [activeKey]);
  // After the centring, so it reads where the strip landed.
  useEdgeFade(nav, useIsPhone());

  return (
    <nav
      ref={nav}
      aria-label={label}
      className={cn(
        "relative -mx-3 -mt-3 px-2",
        scrolls
          ? "flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          : "grid grid-cols-3",
        square.left && "pl-0",
        square.right && "pr-0",
      )}
    >
      {tabs.map((tab, index) => {
        const selected = index === active;
        return (
          <Link
            key={tab.key}
            to={{ search: tab.search }}
            state={state}
            aria-current={selected ? "page" : undefined}
            className={cn(
              "flex h-14 min-w-0 items-center gap-2 rounded-t-xl px-[9px] max-[379px]:gap-1.5 max-[379px]:px-1.5",
              // Inside the scrolling strip, so the focus ring is drawn inwards.
              "[--focus-offset:-2px]",
              scrolls && ["shrink-0", roomy ? "basis-[40%]" : "basis-[30.3%]"],
              // From 768px roomy tabs share the width, scrolling only when they can't all fit.
              scrolls &&
                roomy &&
                "md:min-w-[140px] md:flex-1 md:basis-0 md:gap-1.5 md:px-1.5",
              selected && PANEL_MOOD[tab.mood],
              selected && square.left && "rounded-tl-none pl-4!",
              selected && square.right && "rounded-tr-none pr-4!",
            )}
          >
            {tab.lead}
            <span className="min-w-0 leading-4">
              <span
                className={cn(
                  "block truncate",
                  selected
                    ? "font-semibold text-foreground"
                    : "font-medium text-muted-foreground",
                )}
              >
                {tab.title}
              </span>
              <span
                className={cn(
                  "block truncate text-xs font-semibold tabular-nums",
                  TONE_TEXT[tab.tone] ||
                    (selected ? "text-(--panel-dim)" : "text-muted-foreground"),
                )}
              >
                {tab.word}
              </span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
