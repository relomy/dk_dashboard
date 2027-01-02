import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AppShell from "../components/AppShell";
import { AuthProvider } from "../context/AuthProvider";
import { ProfileProvider } from "../context/ProfileProvider";
import { ShiftsProvider } from "../context/ShiftsProvider";
import { useShiftsFeed } from "../hooks/useShiftsFeed";
import { createShiftsFeed } from "../lib/shifts";
import Live from "../routes/Live";
import { load } from "./liveHarness";

// The real feed runs under the shell; what it stored says which builds it was given. The Live model builder is
// wrapped to count builds. What counts as a visit is the feed's, tested in `shiftsVisit.test.ts`.
const calls = vi.hoisted(() => ({ builds: [] as string[] }));

vi.mock("../lib/liveModel", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/liveModel")>();
  return {
    ...actual,
    buildLiveModel: (
      snapshot: Parameters<typeof actual.buildLiveModel>[0],
      sportKey: string,
    ) => {
      calls.builds.push(sportKey);
      return actual.buildLiveModel(snapshot, sportKey);
    },
  };
});

const store = new Map<string, string>();
let pointer: string;
let served: Record<string, unknown>;
let role: "owner" | "friend";

function stubApi() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/auth/me")) {
        return new Response(
          JSON.stringify({
            user: {
              id: "u1",
              username: "dana",
              role,
              must_change_password: false,
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/auth/csrf")) {
        return new Response(JSON.stringify({ csrf_token: "csrf_1" }), {
          status: 200,
        });
      }
      if (url.includes("/api/latest")) {
        return new Response(
          JSON.stringify({
            latest_snapshot_path: pointer,
            snapshot_at: "2026-10-04T18:41:34Z",
            generated_at: "2026-10-04T18:41:34Z",
            available_sports: ["golf", "nfl"],
            manifest_today_path: "manifest/2026-10-04.json",
          }),
          { status: 200 },
        );
      }
      const path = decodeURIComponent(
        new URL(url, "http://x").searchParams.get("path") ?? "",
      );
      return new Response(JSON.stringify(served[path]), { status: 200 });
    }),
  );
}

/** A later snapshot of the same slate: a new `snapshot_at`, so a new Live model build. */
function laterSnapshot(snapshotAt: string) {
  const snapshot = load();
  snapshot.snapshot_at = snapshotAt;
  return snapshot;
}

function FeedProbe() {
  const shifts = useShiftsFeed();
  return (
    <output data-testid="feed-probe">
      {shifts ? `feed:${shifts.feed().length}` : "no-feed"}
    </output>
  );
}

function renderShell(path: string, element = <Live />) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <ProfileProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/live/:sport" element={element} />
                <Route path="/shifts/:sport" element={<FeedProbe />} />
                <Route path="/settings" element={<FeedProbe />} />
              </Route>
            </Routes>
          </ProfileProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

/** The snapshot time of the last build the feed stored for `sport`, if any. */
function storedAt(sport: string): string | undefined {
  const raw = store.get(`dk_dashboard_shifts_${sport}`);
  return raw
    ? (JSON.parse(raw) as { last: { snapshotAt: string } }).last.snapshotAt
    : undefined;
}

async function recorded(sport: string, snapshotAt = "2026-10-04T18:41:34Z") {
  await vi.waitFor(() => expect(storedAt(sport)).toBe(snapshotAt));
}

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  calls.builds.length = 0;
  store.clear();
  role = "owner";
  pointer = "snapshots/first.json";
  served = { "snapshots/first.json": load() };
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  });
  stubApi();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, "visibilityState");
});

describe("recording Live builds in the shell", () => {
  it("records the viewed sport on page open, building the model once", async () => {
    renderShell("/live/nfl");
    await screen.findByRole("heading", { name: /live: nfl/i });
    await recorded("nfl");

    expect(calls.builds).toEqual(["nfl"]);
  });

  it("records a later poll", async () => {
    const client = renderShell("/live/nfl");
    await recorded("nfl");

    served["snapshots/second.json"] = laterSnapshot("2026-10-04T18:46:34Z");
    pointer = "snapshots/second.json";
    await act(async () => {
      await client.refetchQueries({ queryKey: ["latest"] });
    });

    await recorded("nfl", "2026-10-04T18:46:34Z");
    expect(calls.builds).toEqual(["nfl", "nfl"]);
  });

  it("records on a page without a sport for the last-viewed sport", async () => {
    store.set("dk_dashboard_last_sport", "nfl");
    renderShell("/settings");
    await recorded("nfl");
  });

  it("records nothing on a page without a sport when no sport was viewed yet", async () => {
    renderShell("/settings");
    await screen.findByTestId("feed-probe");
    await vi.waitFor(() =>
      expect(
        vi
          .mocked(globalThis.fetch)
          .mock.calls.some(([input]) =>
            String(input).includes("/api/snapshot"),
          ),
      ).toBe(true),
    );

    expect([...store.keys()].join()).not.toContain("shifts");
  });

  it("records nothing for a sport whose primary contest cannot be built", async () => {
    renderShell("/live/cfb");
    await screen.findByText(/no cfb data/i);

    expect([...store.keys()].join()).not.toContain("shifts");
  });

  it("records the sport the Shifts page shows, not the last-viewed one", async () => {
    store.set("dk_dashboard_last_sport", "golf");
    renderShell("/shifts/nfl");
    await recorded("nfl");

    expect(storedAt("golf")).toBeUndefined();
  });
});

describe("the provider and the tab", () => {
  /** A page that reports what it shows from an effect, which React runs before the provider's. */
  function Page() {
    const feed = useShiftsFeed();
    useEffect(() => feed?.showSummary("nfl"), [feed]);
    return null;
  }

  /** The provider over a spied feed, following no sport unless given one. */
  function renderProvider(sport: string | null = null) {
    const feed = createShiftsFeed({ storage: null });
    const spies = {
      showSummary: vi.spyOn(feed, "showSummary"),
      setVisible: vi.spyOn(feed, "setVisible"),
      record: vi.spyOn(feed, "record"),
      stop: vi.spyOn(feed, "stop"),
    };
    const view = render(
      <QueryClientProvider client={new QueryClient()}>
        <ShiftsProvider sport={sport} feed={feed}>
          <Page />
        </ShiftsProvider>
      </QueryClientProvider>,
    );
    return { ...spies, unmount: view.unmount };
  }

  it("reports the tab hidden and shown, and stops the feed when it goes", () => {
    const { setVisible, stop, unmount } = renderProvider();
    setVisibility("hidden");
    setVisibility("visible");
    expect(setVisible.mock.calls).toEqual([[true], [false], [true]]);

    unmount();
    setVisibility("hidden");
    expect(setVisible).toHaveBeenCalledTimes(3);
    expect(stop).toHaveBeenCalled();
  });

  it("reports a tab opened hidden before any build or page reaches the feed", () => {
    setVisibility("hidden");
    const { setVisible, record, showSummary } = renderProvider("nfl");

    expect(setVisible.mock.calls).toEqual([[false]]);
    expect(setVisible.mock.invocationCallOrder[0]).toBeLessThan(
      record.mock.invocationCallOrder[0],
    );
    expect(setVisible.mock.invocationCallOrder[0]).toBeLessThan(
      showSummary.mock.invocationCallOrder[0],
    );
  });
});

describe("the Live view", () => {
  it("renders as before when the Shifts storage throws", async () => {
    // Only the Shifts keys are blocked: the Profile store is outside this change and does not guard its reads.
    let blocked = 0;
    const guard = (key: string) => {
      if (!key.startsWith("dk_dashboard_shifts_")) return;
      blocked += 1;
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => (guard(key), store.get(key) ?? null),
      setItem: (key: string, value: string) => (
        guard(key),
        void store.set(key, value)
      ),
      removeItem: (key: string) => (guard(key), void store.delete(key)),
    });
    renderShell("/live/nfl");

    expect(
      await screen.findByRole("heading", { name: /live: nfl/i }),
    ).toBeInTheDocument();
    await vi.waitFor(() => expect(blocked).toBeGreaterThan(0));
  });

  it("renders as before when storage is missing", async () => {
    vi.stubGlobal("localStorage", undefined);
    renderShell("/live/nfl");

    expect(
      await screen.findByRole("heading", { name: /live: nfl/i }),
    ).toBeInTheDocument();
  });
});

describe("useShiftsFeed", () => {
  it("gives pages under the shell the feed", async () => {
    renderShell("/settings");

    await vi.waitFor(() =>
      expect(screen.getByTestId("feed-probe")).toHaveTextContent("feed:0"),
    );
  });
});

describe("for a friend", () => {
  it("gives pages under the shell the feed", async () => {
    role = "friend";
    renderShell("/settings");
    await vi.waitFor(() =>
      expect(screen.getByTestId("feed-probe")).toHaveTextContent("feed:0"),
    );
  });

  it("records each Live model build", async () => {
    role = "friend";
    renderShell("/live/nfl");
    await recorded("nfl");
  });
});
