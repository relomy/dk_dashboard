import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, vi } from "vitest";
import { ShiftsContext } from "../context/ShiftsContext";
import { ShiftsProvider } from "../context/ShiftsProvider";
import { memoryStorage } from "../lib/__tests__/shiftsTestKit";
import type { LiveModel } from "../lib/liveModel";
import {
  createShiftsFeed,
  type ShiftItem,
  type ShiftsFeed,
  type VipShiftItem,
} from "../lib/shifts";
import Shifts from "../routes/Shifts";
import { load } from "./liveHarness";

// Sample feed outputs over the NFL fixture's VIPs (provenance in public/mock/PRODUCER_FIXTURE.md).
export const VIP = {
  empire: "5275499864",
  cubbies: "5280114900",
  tuck: "5280874445",
};
export const NAME = {
  empire: "EmpireMaker2",
  cubbies: "Cubbiesftw23",
  tuck: "tuck8989",
};

export function vipItem(
  key: keyof typeof VIP,
  overrides: Partial<VipShiftItem> = {},
): VipShiftItem {
  return {
    id: `vip-${key}`,
    kind: "vip",
    priority: "normal",
    detectedAt: 0,
    snapshotAt: "2026-10-04T18:00:00Z",
    vipKey: VIP[key],
    rank: { from: 600, to: 580 },
    points: { from: 30, to: 34.5 },
    distanceToCashPoints: { from: -20, to: -15.5 },
    distanceToCashRank: { from: -300, to: -280 },
    ...overrides,
  };
}

/** A feed stub holding fixed items and no comparison, for tests that only need the page shell around it. */
export function stubFeed(initial: ShiftItem[]) {
  const feed = {
    record: vi.fn(),
    feed: () => initial,
    comparison: () => null,
    setVisible: vi.fn(),
    showSummary: () => () => {},
    stop: vi.fn(),
    unsurfaced: () =>
      initial.filter((item) => item.priority === "high" && !item.surfaced),
    awaySummary: () => null,
    seenSnapshotAt: () => null,
    markShown: vi.fn(),
    markSurfaced: vi.fn(),
    subscribe: () => () => {},
  } satisfies ShiftsFeed;
  return feed;
}

/** A real feed over the NFL fixture that last saw `builds[0]` and has since recorded the rest. */
export function recordedFeed(...builds: LiveModel[]) {
  return recordedFeedAt(() => Date.parse("2026-10-04T18:41:34Z"), ...builds);
}

/** `recordedFeed` over a clock the test moves. */
export function recordedFeedAt(now: () => number, ...builds: LiveModel[]) {
  const feed = createShiftsFeed({ storage: memoryStorage(), now });
  builds.forEach((model) => feed.record(model));
  return feed;
}

/** Renames lineups everywhere in a raw snapshot, in place: `{ EmpireMaker2: "dana (1/2)" }`. */
export function renameLineups(node: unknown, names: Record<string, string>) {
  if (!node || typeof node !== "object") return;
  const fields = node as Record<string, unknown>;
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value === "string" && Object.hasOwn(names, value))
      fields[key] = names[value];
    else renameLineups(value, names);
  }
}

/** The username endpoint's answer: the saved name, else none saved and `login` in effect. */
export function usernameResponse(
  saved: string | undefined,
  login = "dana",
): Response {
  return new Response(
    JSON.stringify({
      draftkings_username: saved ?? null,
      effective_username: saved ?? login,
    }),
    { status: 200 },
  );
}

function stubApi(
  snapshotStatus: number,
  { snapshot, replay }: Served,
  username: string | undefined,
) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/account/draftkings-username"))
        return usernameResponse(username);
      if (url.includes("/api/replay"))
        return replay
          ? new Response(JSON.stringify(replay()), { status: 200 })
          : new Response(
              JSON.stringify({
                error: { code: "not_found", message: "Not found" },
              }),
              { status: 404 },
            );
      if (url.includes("/api/latest")) {
        return new Response(
          JSON.stringify({
            latest_snapshot_path: "snapshots/live.json",
            snapshot_at: "2026-10-04T18:41:34Z",
            generated_at: "2026-10-04T18:41:34Z",
            available_sports: ["nfl"],
            manifest_today_path: "manifest/2026-10-04.json",
          }),
          { status: 200 },
        );
      }
      if (snapshotStatus !== 200) {
        return new Response(
          JSON.stringify({
            error: { code: "boom", message: "Snapshot failed to load" },
          }),
          {
            status: snapshotStatus,
          },
        );
      }
      return new Response(JSON.stringify(snapshot ?? load()), { status: 200 });
    }),
  );
}

/** What the API serves besides the pointer: the snapshot, and the contest's replay file if it has one. */
interface Served {
  snapshot?: unknown;
  replay?: () => unknown;
}

export async function renderShifts(
  feed: ShiftsFeed | null,
  username?: string,
  snapshotStatus = 200,
  path = "/shifts/nfl",
  served: Served = {},
) {
  stubApi(snapshotStatus, served, username);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const routes = (
    <Routes>
      <Route path="/shifts/:sport" element={<Shifts />} />
    </Routes>
  );
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        {feed ? (
          // The provider reports visibility, and with no sport it records nothing.
          <ShiftsProvider sport={null} feed={feed}>
            {routes}
          </ShiftsProvider>
        ) : (
          <ShiftsContext.Provider value={null}>{routes}</ShiftsContext.Provider>
        )}
      </MemoryRouter>
    </QueryClientProvider>,
  );
  if (snapshotStatus === 200 && feed) {
    // The page's heading also titles the snapshot's loading message, so wait for that to go first.
    await waitFor(() => {
      expect(screen.queryByText("Loading snapshot...")).toBeNull();
      expect(
        screen.queryByRole("heading", { name: "Shifts" }) ??
          screen.queryByText(/nothing to follow/i),
      ).toBeTruthy();
    });
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});
