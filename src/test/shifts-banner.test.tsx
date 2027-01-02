import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import ShiftsBanner from "../components/shifts/ShiftsBanner";
import { ShiftsContext } from "../context/ShiftsContext";
import { renameLineups, usernameResponse } from "./shiftsRouteTestKit";
import type {
  ContestShiftItem,
  ShiftItem,
  ShiftsFeed,
  AwaySummary,
  VipShiftItem,
} from "../lib/shifts";
import { load } from "./liveHarness";

// Sample feed outputs over the NFL fixture's VIPs (provenance in public/mock/PRODUCER_FIXTURE.md).
const VIP = { empire: "5275499864", cubbies: "5280114900", tuck: "5280874445" };

function crossingItem(
  key: keyof typeof VIP,
  overrides: Partial<VipShiftItem> = {},
): VipShiftItem {
  return {
    id: `vip-${key}`,
    kind: "vip",
    priority: "high",
    detectedAt: 0,
    snapshotAt: "2026-10-04T18:00:00Z",
    vipKey: VIP[key],
    rank: { from: 600, to: 580 },
    points: { from: 30, to: 34.5 },
    distanceToCashPoints: { from: -0.3, to: 2.2 },
    distanceToCashRank: { from: 4, to: -2 },
    crossing: { path: "in", cause: null },
    ...overrides,
  };
}

function completedItem(): ContestShiftItem {
  return {
    id: "contest-1",
    kind: "contest-state",
    priority: "high",
    detectedAt: 0,
    snapshotAt: "2026-10-04T18:00:00Z",
    state: { from: "live", to: "completed" },
  };
}

/** A feed stub holding fixed items. `markSurfaced` flags the items and notifies, as the real feed does. */
function stubFeed(initial: ShiftItem[], away: AwaySummary | null = null) {
  let items = initial;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  const feed = {
    record: vi.fn(),
    feed: () => items,
    unsurfaced: () =>
      items.filter((item) => item.priority === "high" && !item.surfaced),
    awaySummary: () => away,
    seenSnapshotAt: () => null,
    comparison: () => null,
    setVisible: vi.fn(),
    showSummary: () => () => {},
    stop: vi.fn(),
    markShown: vi.fn(),
    markSurfaced: vi.fn((ids: string[]) => {
      items = items.map((item) =>
        ids.includes(item.id) ? { ...item, surfaced: true } : item,
      );
      notify();
    }),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  } satisfies ShiftsFeed;
  return {
    feed,
    /** Replaces the feed's items, as a poll would. */
    set(next: ShiftItem[]) {
      items = next;
      notify();
    },
  };
}

function stubApi(
  saved?: string,
  login?: string | null,
  names: Record<string, string> = {},
) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/account/draftkings-username"))
        return login === null
          ? new Response("{}", { status: 500 })
          : usernameResponse(saved, login);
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
      const snapshot: unknown = load();
      renameLineups(snapshot, names);
      return new Response(JSON.stringify(snapshot), { status: 200 });
    }),
  );
}

function tree(feed: ShiftsFeed, sport: string) {
  return (
    <ShiftsContext.Provider value={feed}>
      <ShiftsBanner sport={sport} />
    </ShiftsContext.Provider>
  );
}

async function renderBanner(
  feed: ShiftsFeed,
  saved?: string,
  login?: string | null,
  names?: Record<string, string>,
) {
  stubApi(saved, login, names);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = (props: { sport: string }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter>{tree(feed, props.sport)}</MemoryRouter>
    </QueryClientProvider>
  );
  const result = render(view({ sport: "nfl" }));
  // The banner words rows with VIP names from the snapshot; let the fetch and the model build settle.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
  return {
    ...result,
    rerenderWith: (props: { sport: string }) => result.rerender(view(props)),
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const banner = () => screen.queryByRole("region", { name: "Shifts banner" });
const row = () => screen.getByRole("link");
const dismiss = () =>
  fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
const AWAY: AwaySummary = { minutesAway: 120 };

describe("the Shifts banner", () => {
  it("shows nothing without a crossing, a completion or an absence", async () => {
    const { feed } = stubFeed([
      crossingItem("empire", { priority: "normal", crossing: undefined }),
      crossingItem("cubbies", { surfaced: true }),
    ]);
    await renderBanner(feed);
    expect(banner()).toBeNull();
  });

  it("names one or two crossings with the side each ended on, linking to the Summary", async () => {
    const { feed } = stubFeed([
      crossingItem("empire", {
        crossing: { path: "in then out", cause: null },
      }),
      crossingItem("cubbies", {
        crossing: { path: "out then in", cause: null },
      }),
    ]);
    await renderBanner(feed);
    expect(row()).toHaveAccessibleName(
      "EmpireMaker2 out, Cubbiesftw23 in. Open Shifts",
    );
    expect(row()).toHaveTextContent("EmpireMaker2 out Cubbiesftw23 in");
    expect(row().getAttribute("href")).toBe("/shifts/nfl");
    expect(screen.getByTestId("crossed-out")).toBeInTheDocument();
    expect(screen.getByTestId("crossed-in")).toBeInTheDocument();
  });

  it("counts three or more behind up to four avatars", async () => {
    const { feed } = stubFeed(
      (["empire", "cubbies", "tuck", "empire", "tuck"] as const).map(
        (vip, index) => crossingItem(vip, { id: `vip-${index}` }),
      ),
    );
    await renderBanner(feed);
    expect(row()).toHaveTextContent("5 crossed the cash line");
    expect(screen.getAllByTestId("crossed-in")).toHaveLength(4);
  });

  it('says "You" for the VIP with the saved DraftKings username', async () => {
    const { feed } = stubFeed([crossingItem("empire")]);
    await renderBanner(feed, "empiremaker2");
    await waitFor(() => expect(row()).toHaveTextContent("You in"));
  });

  it('keeps each entry\'s number on "You" when the user has two', async () => {
    const { feed } = stubFeed([
      crossingItem("empire"),
      crossingItem("cubbies"),
    ]);
    await renderBanner(feed, "dana", undefined, {
      EmpireMaker2: "dana (1/2)",
      Cubbiesftw23: "dana (2/2)",
    });
    await waitFor(() =>
      expect(row()).toHaveAccessibleName(
        "You (1/2) in, You (2/2) in. Open Shifts",
      ),
    );
  });

  it('gives the "You" avatars the username\'s initials', async () => {
    const { feed } = stubFeed(
      (["empire", "cubbies", "tuck"] as const).map((vip) => crossingItem(vip)),
    );
    await renderBanner(feed, "dana", undefined, { EmpireMaker2: "dana (1/2)" });
    expect(await screen.findByText("DA")).toBeInTheDocument();
    expect(screen.queryByText("YO")).toBeNull();
  });

  it('says "You" for the VIP with the login name when none is saved', async () => {
    const { feed } = stubFeed([crossingItem("empire")]);
    await renderBanner(feed, undefined, "empiremaker2");
    await waitFor(() => expect(row()).toHaveTextContent("You in"));
  });

  it('calls no one "You" when the username cannot be loaded', async () => {
    const { feed } = stubFeed([crossingItem("empire")]);
    await renderBanner(feed, undefined, null);
    expect(row()).toHaveTextContent("EmpireMaker2");
    expect(row()).not.toHaveTextContent("You");
  });

  it("says nobody crossed after a long absence", async () => {
    const { feed } = stubFeed([], AWAY);
    await renderBanner(feed);
    expect(row()).toHaveTextContent("Nobody crossed the cash line in 2 h");
  });

  it("does not say so while a dismissed crossing is still unread", async () => {
    const { feed } = stubFeed(
      [crossingItem("empire", { surfaced: true })],
      AWAY,
    );
    await renderBanner(feed);
    expect(banner()).toBeNull();
  });

  it("puts the contest completing ahead of unread crossings", async () => {
    const { feed } = stubFeed([crossingItem("empire"), completedItem()], AWAY);
    await renderBanner(feed);
    expect(row()).toHaveTextContent("Contest complete: final standings in");
    expect(banner()).not.toHaveTextContent("EmpireMaker2");
  });
});

describe("dismissing", () => {
  it("surfaces everything the banner stands for, the hidden crossings too", async () => {
    const { feed } = stubFeed([crossingItem("empire"), completedItem()], AWAY);
    await renderBanner(feed);
    dismiss();
    expect(feed.markSurfaced).toHaveBeenCalledWith(["contest-1", "vip-empire"]);
    expect(banner()).toBeNull();
  });

  it("dismisses the absence line", async () => {
    const { feed } = stubFeed([], AWAY);
    await renderBanner(feed);
    dismiss();
    expect(banner()).toBeNull();
  });

  it("comes back for a crossing that arrives later", async () => {
    const stub = stubFeed([crossingItem("empire")]);
    await renderBanner(stub.feed);
    dismiss();
    act(() =>
      stub.set([
        crossingItem("empire", { surfaced: true }),
        crossingItem("cubbies"),
      ]),
    );
    expect(row()).toHaveTextContent("Cubbiesftw23 in");
    expect(row()).not.toHaveTextContent("EmpireMaker2");
  });
});

describe("the Shifts banner as a place shifts are shown", () => {
  it("marks the crossings it stands for as shown", async () => {
    const { feed } = stubFeed([
      crossingItem("empire"),
      crossingItem("tuck", { priority: "normal", crossing: undefined }),
    ]);
    await renderBanner(feed);
    expect(feed.markShown).toHaveBeenLastCalledWith(["vip-empire"]);
  });

  it("marks only the completion while it covers the crossings", async () => {
    const { feed } = stubFeed([crossingItem("empire"), completedItem()]);
    await renderBanner(feed);
    expect(feed.markShown).toHaveBeenLastCalledWith(["contest-1"]);
  });
});
