import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, vi } from "vitest";
import snapshotFixture from "../../public/mock/snapshots/live-2026-10-03T20-48-31Z.json";
import App from "../App";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

export const sportsSnapshot = {
  ...snapshotFixture,
  sports: {
    nba: { ...snapshotFixture.sports.mlb, status: "ok" },
    nfl: { ...snapshotFixture.sports.mlb, status: "stale" },
    mlb: { ...snapshotFixture.sports.mlb, status: "error" },
  },
};

export function stubApi(
  role: "owner" | "friend",
  snapshot: unknown = sportsSnapshot,
  /** Answers a request ahead of the stubs below; undefined leaves it to them. */
  route?: (url: string) => Promise<Response> | undefined,
) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const routed = route?.(url);
      if (routed) return routed;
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
      if (url.includes("/api/auth/logout")) {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      if (url.includes("/api/latest")) {
        return new Response(
          JSON.stringify({
            latest_snapshot_path: "snapshots/live-2026-10-03T20-48-31Z.json",
            snapshot_at: "2026-10-03T20:48:31Z",
            generated_at: "2026-10-03T20:48:31Z",
            available_sports: [],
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

/** `beside` renders inside the app's router, for a test to reach its history. */
export function renderApp(path: string, now?: number, beside?: ReactNode) {
  if (now === undefined) {
    vi.spyOn(Date, "now").mockReturnValue(
      Date.parse("2026-10-03T20:48:31Z") + 60_000,
    );
  } else {
    vi.setSystemTime(now);
  }
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <App />
        {beside}
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

export function openUserMenu() {
  fireEvent.pointerDown(screen.getByRole("button", { name: /user menu/i }), {
    button: 0,
    ctrlKey: false,
  });
  return screen.getByRole("menu");
}
