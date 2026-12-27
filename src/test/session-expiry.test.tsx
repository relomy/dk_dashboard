import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "../App";
import { SNAPSHOT_POLL_MS } from "../lib/pollInterval";
import { load } from "./liveHarness";
import { json } from "./myContestsTestKit";

const SNAPSHOT_PATH = "snapshots/live-2026-10-04T18-41-34Z.json";
const USER = {
  id: "alice",
  username: "alice",
  role: "friend",
  must_change_password: false,
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const unauthorized = () =>
  json({ error: { code: "unauthorized", message: "no" } }, 401);

function LocationProbe() {
  return <output data-testid="location">{useLocation().pathname}</output>;
}

/** Shows the Live page over a snapshot; `server` changes what the next request gets. */
async function renderSignedInLive() {
  const server = { signedIn: true, pointerStatus: 200, meCalls: 0 };
  const snapshot: unknown = load();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/auth/me")) {
        server.meCalls += 1;
        return server.signedIn ? json({ user: USER }) : unauthorized();
      }
      if (url.includes("/api/auth/csrf")) {
        return json({ csrf_token: "csrf_1" });
      }
      if (url.includes("/api/auth/login")) {
        server.signedIn = true;
        server.pointerStatus = 200;
        return json({ user: USER });
      }
      if (url.includes("/api/latest")) {
        return server.pointerStatus === 200
          ? json({
              latest_snapshot_path: SNAPSHOT_PATH,
              snapshot_at: "2026-10-04T18:41:34Z",
              generated_at: "2026-10-04T18:41:34Z",
              available_sports: ["golf", "nfl"],
              manifest_today_path: "manifest/2026-10-04.json",
            })
          : json({}, server.pointerStatus);
      }
      if (url.includes("/api/snapshot")) {
        return json(snapshot);
      }
      return json({ error: { code: "not_found", message: "Not found" } }, 404);
    }),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/live/nfl"]}>
        <App />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole("navigation", { name: /live views/i });
  return { server, queryClient };
}

const poll = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(SNAPSHOT_POLL_MS);
  });

const location = () => screen.getByTestId("location").textContent;

it("shows the sign-in page when a poll finds the session ended, then returns", async () => {
  const { server, queryClient } = await renderSignedInLive();

  server.signedIn = false;
  server.pointerStatus = 401;
  await poll();

  await screen.findByLabelText("Username");
  expect(location()).toBe("/login");
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0);

  fireEvent.change(screen.getByLabelText("Username"), {
    target: { value: "alice" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "a-long-password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

  await screen.findByRole("navigation", { name: /live views/i });
  expect(location()).toBe("/live/nfl");
});

it("stays on the page when the session is still good after a poll's 401", async () => {
  const { server } = await renderSignedInLive();

  server.pointerStatus = 401;
  await poll();

  await waitFor(() => expect(server.meCalls).toBe(2));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(location()).toBe("/live/nfl");
  expect(
    screen.getByRole("navigation", { name: /live views/i }),
  ).toBeInTheDocument();
});

it("does not check the session when a poll fails for another reason", async () => {
  const { server, queryClient } = await renderSignedInLive();

  server.signedIn = false;
  server.pointerStatus = 500;
  await poll();

  await waitFor(() =>
    expect(queryClient.getQueryState(["latest"])?.status).toBe("error"),
  );
  expect(server.meCalls).toBe(1);
  expect(location()).toBe("/live/nfl");
  expect(
    screen.getByRole("navigation", { name: /live views/i }),
  ).toBeInTheDocument();
});
