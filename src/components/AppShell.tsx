import { useEffect, useRef, useState } from "react";
import {
  Link,
  matchPath,
  Outlet,
  useLocation,
  useSearchParams,
} from "react-router-dom";
import { ShiftsProvider } from "../context/ShiftsProvider";
import { TopBarSlotContext } from "../context/TopBarSlotContext";
import { useIsPhone } from "../hooks/useMediaQuery";
import { useLatestSnapshot } from "../hooks/useSnapshot";
import { useSnapshotClock } from "../hooks/useSnapshotClock";
import { readLastViewedSport } from "../lib/landing";
import { chosenTab, liveDay, upcomingSports } from "../lib/liveDay";
import type { LiveSnapshot } from "../lib/interpretedSnapshot";
import { describeFreshness } from "../lib/snapshotStatus";
import ShiftsBanner from "./shifts/ShiftsBanner";
import ShiftsEntry from "./shifts/ShiftsEntry";
import { SportSwitcher } from "./phone/SportSwitcher";
import SportTabs, { type SportTab } from "./SportTabs";
import UserMenu from "./UserMenu";

/** The sport a /live/:sport or /shifts/:sport page is showing, if any. */
function sportFromPath(pathname: string): string | null {
  const match =
    matchPath("/live/:sport", pathname) ??
    matchPath("/shifts/:sport/*", pathname);
  return match?.params.sport ?? null;
}

/**
 * Whether the live page on screen shows the upcoming contest while `sports` holds another, whose game
 * line and Shifts banner would then sit above it.
 */
function useOtherContestOffScreen(
  snapshot: LiveSnapshot | undefined,
  now: number,
): boolean {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const sport = matchPath("/live/:sport", pathname)?.params.sport;
  if (!snapshot || !sport) return false;
  const day = liveDay(snapshot, sport.toLowerCase(), {
    now,
    link: params.get("contest"),
    choice: chosenTab(params),
  });
  return day.shows === "upcoming" && day.contest !== null;
}

/** Set on the shell to the sticky header's height, so a page can park its own sticky parts below the header. */
const HEADER_HEIGHT_VAR = "--app-header-height";

function AppShell() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const shell = useRef<HTMLDivElement | null>(null);
  const header = useRef<HTMLElement | null>(null);
  const { pathname } = useLocation();
  const outcome = useLatestSnapshot();
  const now = useSnapshotClock();
  const isPhone = useIsPhone();
  const snapshot = outcome.kind === "ready" ? outcome.snapshot : undefined;
  const offScreen = useOtherContestOffScreen(snapshot, now);

  const tabs: SportTab[] = [];
  if (outcome.kind === "ready") {
    const statuses = describeFreshness(outcome.snapshot, now).sports;
    const upcoming = upcomingSports(outcome.snapshot, now);
    for (const sport of new Set([...Object.keys(statuses), ...upcoming])) {
      tabs.push({
        sport,
        status: statuses[sport] ?? null,
        upcoming: upcoming.includes(sport),
      });
    }
  }
  const currentSport = sportFromPath(pathname);
  // The sport the Shifts feed follows and its entry point links to: the one on screen, else the last-viewed one.
  const shiftsSport =
    (currentSport ?? readLastViewedSport())?.toLowerCase() ?? null;

  useEffect(() => {
    const shellEl = shell.current;
    const headerEl = header.current;
    if (!shellEl || !headerEl) {
      return;
    }
    const publish = () =>
      shellEl.style.setProperty(
        HEADER_HEIGHT_VAR,
        `${headerEl.offsetHeight}px`,
      );
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(headerEl);
    return () => observer.disconnect();
  }, []);

  const actions = (
    <>
      <ShiftsEntry sport={shiftsSport} />
      <UserMenu />
    </>
  );

  return (
    <ShiftsProvider sport={shiftsSport}>
      <div ref={shell} className="flex min-h-screen flex-col">
        <header
          ref={header}
          className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur"
        >
          {isPhone ? (
            <div className="flex h-14 items-center pr-1.5 pl-4">
              <SportSwitcher
                snapshot={snapshot}
                now={now}
                hideGame={offScreen}
                current={currentSport}
              />
              {actions}
            </div>
          ) : (
            <div className="flex items-center gap-3 px-4 py-2 text-xs">
              <Link
                to="/"
                className="shrink-0 font-bold tracking-tight text-foreground"
              >
                DK/LIVE
              </Link>
              <SportTabs tabs={tabs} currentSport={currentSport} />
              <div className="ml-auto flex shrink-0 items-center gap-3">
                <div
                  ref={setSlot}
                  className="flex items-center gap-3 empty:hidden"
                />
                {actions}
              </div>
            </div>
          )}
        </header>
        {offScreen || matchPath("/shifts/:sport/*", pathname) ? null : (
          <ShiftsBanner sport={shiftsSport} />
        )}
        <TopBarSlotContext.Provider value={slot}>
          <main className="flex-1">
            <Outlet />
          </main>
        </TopBarSlotContext.Provider>
      </div>
    </ShiftsProvider>
  );
}

export default AppShell;
