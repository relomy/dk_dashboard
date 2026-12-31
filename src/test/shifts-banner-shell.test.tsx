import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AppShell from "../components/AppShell";
import { AuthProvider } from "../context/AuthProvider";
import { ProfileProvider } from "../context/ProfileProvider";
import { contestOf, load } from "./liveHarness";

// The banner with the real Shifts feed behind the app shell: what shows, what a reload brings back, and what a
// long absence summarises. Time is the clock the shell reads, so a "reload" is a remount at a later `Date.now()`.

const store = new Map<string, string>();
let pointer: string;
let served: Record<string, unknown>;
let role: "owner" | "friend";

const T0 = Date.parse("2026-10-04T18:41:34Z");
const MINUTE = 60_000;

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

function renderShell(path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <ProfileProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/live/:sport" element={<p>live page</p>} />
                <Route path="/shifts/:sport/*" element={<p>shifts page</p>} />
              </Route>
            </Routes>
          </ProfileProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { client, ...view };
}

/** A snapshot where each named NFL VIP has moved from just outside cashing to just inside it. */
function cashedIn(...names: string[]) {
  const snapshot = load();
  const metrics = contestOf(snapshot).metrics.distance_to_cash.per_vip;
  for (const name of names) {
    const row = metrics.find(
      (vip: { display_name: string }) => vip.display_name === name,
    );
    row.points_delta = 2.2;
    row.rank_delta = -2;
  }
  return snapshot;
}

/** The golf VIP Cubbiesftw23 moved inside the cash line. */
function golfCashedIn() {
  const snapshot = load();
  const row = contestOf(snapshot, "golf").metrics.distance_to_cash.per_vip.find(
    (vip: { display_name: string }) => vip.display_name === "Cubbiesftw23",
  );
  row.points_delta = 2;
  row.rank_delta = -2;
  return snapshot;
}

async function poll(client: QueryClient, snapshot: unknown) {
  // The feed exists as soon as the shell mounts, so let it record the first snapshot as its baseline before a poll.
  await vi.waitFor(() =>
    expect(
      [...store.keys()].some((key) => key.startsWith("dk_dashboard_shifts_")),
    ).toBe(true),
  );
  const path = `snapshots/poll-${Math.random()}.json`;
  served[path] = snapshot;
  pointer = path;
  await act(async () => {
    await client.refetchQueries({ queryKey: ["latest"] });
  });
}

/** Waits for the first Live build to be recorded, so a later remount is a return rather than a first visit. */
const seeded = () =>
  vi.waitFor(() => expect(store.has("dk_dashboard_shifts_nfl")).toBe(true));

const banner = () => screen.queryByRole("region", { name: "Shifts banner" });

beforeEach(() => {
  store.clear();
  role = "owner";
  pointer = "snapshots/first.json";
  served = { "snapshots/first.json": load() };
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  });
  stubApi();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the Shifts banner in the app shell", () => {
  it("shows nothing before anything crosses the cash line", async () => {
    renderShell("/live/nfl");
    await screen.findByText("live page");
    await screen.findByRole("link", {
      name: "Shifts, no unread cash crossings",
    });
    expect(banner()).toBeNull();
  });

  const row = () =>
    screen.findByRole("link", { name: /Open Shifts|cash line/ });

  it("shows a crossing on the Live page, linking to the Shifts page", async () => {
    const { client } = renderShell("/live/nfl");
    await screen.findByRole("link", {
      name: "Shifts, no unread cash crossings",
    });
    vi.setSystemTime(T0 + MINUTE);
    await poll(client, cashedIn("EmpireMaker2"));
    expect(await row()).toHaveTextContent("EmpireMaker2 in");
    expect((await row()).getAttribute("href")).toBe("/shifts/nfl");
    expect(
      screen.getByRole("link", { name: "Shifts, 1 unread cash crossing" }),
    ).toBeInTheDocument();
  });

  it("is not above an upcoming contest that the Live page shows instead", async () => {
    const { client } = renderShell("/live/nfl?contest=9");
    await screen.findByText("live page");
    const next = cashedIn("EmpireMaker2");
    await poll(client, next);
    expect(await row()).toBeInTheDocument();

    await poll(client, {
      ...next,
      upcoming_contests: {
        nfl: {
          contest_id: "9",
          contest_key: "nfl:9",
          draftkings_sport: "NFL",
          draftkings_url: "https://www.draftkings.com/contest/gamecenter/9#/",
          name: "next",
          start_time: "2026-10-04T23:00:00Z",
          vips: [],
          vips_complete: true,
        },
      },
    });
    await vi.waitFor(() => expect(banner()).toBeNull());
  });

  it("is shown to a friend too", async () => {
    role = "friend";
    const { client } = renderShell("/live/nfl");
    await screen.findByText("live page");
    await poll(client, cashedIn("EmpireMaker2"));
    expect(await row()).toHaveTextContent("EmpireMaker2 in");
  });

  it("is not on the Shifts page", async () => {
    const first = renderShell("/live/nfl");
    await seeded();
    first.unmount();
    served["snapshots/first.json"] = cashedIn("EmpireMaker2");
    vi.setSystemTime(T0 + MINUTE * 20);
    renderShell("/shifts/nfl");
    await screen.findByText("shifts page");
    await screen.findByRole("link", {
      name: "Shifts, 1 unread cash crossing",
    });
    expect(banner()).toBeNull();
  });

  it("does not bring a dismissed banner back after a reload, and brings back one that was never dismissed", async () => {
    const first = renderShell("/live/nfl");
    await screen.findByRole("link", {
      name: "Shifts, no unread cash crossings",
    });
    vi.setSystemTime(T0 + MINUTE);
    await poll(first.client, cashedIn("EmpireMaker2"));
    await row();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(banner()).toBeNull();

    first.unmount();
    served["snapshots/first.json"] = cashedIn("EmpireMaker2", "tuck8989");
    pointer = "snapshots/first.json";
    vi.setSystemTime(T0 + 20 * MINUTE);
    const second = renderShell("/live/nfl");
    expect(await row()).toHaveTextContent("tuck8989 in");
    expect(banner()).not.toHaveTextContent("EmpireMaker2");

    second.unmount();
    vi.setSystemTime(T0 + 41 * MINUTE);
    renderShell("/live/nfl");
    expect(await row()).toHaveTextContent("tuck8989 in");
  });

  it("says nobody crossed after a long absence", async () => {
    const first = renderShell("/live/nfl");
    await seeded();
    first.unmount();

    vi.setSystemTime(T0 + 45 * MINUTE + 5000);
    renderShell("/live/nfl");
    expect(await row()).toHaveTextContent(
      "Nobody crossed the cash line in 45 min",
    );
  });

  it("shows the sport on screen and follows a change of sport", async () => {
    const { client } = renderShell("/live/nfl");
    await screen.findByRole("link", {
      name: "Shifts, no unread cash crossings",
    });
    fireEvent.click(await screen.findByRole("link", { name: /golf/i }));
    await screen.findByRole("link", { name: /^Shifts, .*cash crossings?$/ });

    vi.setSystemTime(T0 + MINUTE);
    const both = cashedIn("EmpireMaker2");
    const golf = golfCashedIn();
    both.sports.golf = golf.sports.golf;
    await poll(client, both);
    expect(await row()).toHaveTextContent("Cubbiesftw23 in");

    fireEvent.click(screen.getByRole("link", { name: /nfl/i }));
    expect(await row()).toHaveTextContent("EmpireMaker2 in");
    expect(banner()).not.toHaveTextContent("Cubbiesftw23");
  });
});
