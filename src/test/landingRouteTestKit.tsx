import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, vi } from "vitest";
// Exported by the dk_results producer; provenance in public/mock/PRODUCER_FIXTURE.md.
import producerSnapshot from "../../public/mock/snapshots/live-2026-10-03T20-48-31Z.json";
import App from "../App";
import type { Snapshot } from "../lib/types";
import { Path } from "./landingPath";

export const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  // Node's own `localStorage` shadows jsdom's in this environment, so tests bring a working one.
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

/** A copy of the producer fixture, or of another mock snapshot, to change per test. */
export function load(fixture: unknown = producerSnapshot): Snapshot {
  return structuredClone(fixture) as unknown as Snapshot;
}

/** Passed as the username to make its request never settle. */
export const NEVER_ANSWERS = Symbol("never answers");

/** `username` is the effective DraftKings username; null makes that request fail. */
export function stubApi(
  snapshot: Snapshot,
  username: string | null | typeof NEVER_ANSWERS = null,
) {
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
              role: "friend",
              must_change_password: false,
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/account/draftkings-username")) {
        if (username === NEVER_ANSWERS) return new Promise<Response>(() => {});
        return username === null
          ? new Response("{}", { status: 500 })
          : new Response(
              JSON.stringify({
                draftkings_username: null,
                login_username: "dana",
                effective_username: username,
              }),
              { status: 200 },
            );
      }
      if (url.includes("/api/latest")) {
        return new Response(
          JSON.stringify({
            latest_snapshot_path: "snapshots/live-2026-10-03T20-48-31Z.json",
            snapshot_at: "2026-10-03T20:48:31Z",
            generated_at: "2026-10-03T20:48:31Z",
            available_sports: ["cfb", "golf", "mlb"],
            manifest_today_path: "manifest/2026-10-03.json",
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/snapshot")) {
        return new Response(JSON.stringify(snapshot), { status: 200 });
      }
      return new Response(
        JSON.stringify({ error: { code: "not_found", message: "Not found" } }),
        { status: 404 },
      );
    }),
  );
}

export function renderApp(
  path: string,
  queries: { retry?: number | false } = { retry: false },
) {
  vi.spyOn(Date, "now").mockReturnValue(
    Date.parse("2026-10-03T20:48:31Z") + 60_000,
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <App />
        <Path />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

export const currentPath = () =>
  screen.getByLabelText("current path").textContent;

// Every test renders the whole App (auth, latest, snapshot fetches) on the full producer fixture, and the first in
// the file also pays for the cold start. Under full-suite load that can outrun findBy's default 1s, so the
// landing waits get 3s: still well inside the 5s test timeout, so a view that never appears fails here.
export const APP_READY = { timeout: 3000 };
