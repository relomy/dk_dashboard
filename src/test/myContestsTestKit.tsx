import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, vi } from "vitest";
import App from "../App";

export interface Row {
  name: string;
  rank: number;
  points: number | null;
  payout_cents: number | null;
}

export function contest(
  id: string,
  sport: string,
  name: string,
  startTime: string | null,
  entries: Row[],
  paidPlaces: number | null = null,
) {
  return {
    paid_places: paidPlaces,
    contest_id: id,
    sport,
    name,
    start_time: startTime,
    entries,
  };
}

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

/** Stubs fetch: `results` null means results/recent.json does not exist yet (404). */
export function stubApi(options: { results: unknown; saved?: string | null }) {
  const saved = options.saved ?? null;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/auth/me")) {
        return json({
          user: {
            id: "u1",
            username: "friend",
            role: "friend",
            must_change_password: false,
          },
        });
      }
      if (url.includes("/api/account/draftkings-username")) {
        return json({
          draftkings_username: saved,
          login_username: "friend",
          effective_username: saved ?? "friend",
        });
      }
      // A snapshot with no sports: nothing running, and nothing that failed to load.
      if (url.includes("/api/latest")) {
        return json({ latest_snapshot_path: "snapshots/empty.json" });
      }
      if (url.includes("/api/snapshot")) {
        return json({
          schema_version: 3,
          snapshot_at: "2026-12-27T12:00:00Z",
          generated_at: "2026-12-27T12:00:00Z",
          sports: {},
        });
      }
      if (url.includes("/api/results")) {
        return options.results === null
          ? json({ error: { code: "results_not_found", message: "none" } }, 404)
          : json(options.results);
      }
      return json({ error: { code: "not_found", message: "Not found" } }, 404);
    }),
  );
}

export function renderAt(
  path: string,
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Ranks 1..n, points 100 - rank, and `payout_cents` 1000 for the first `paid` ranks; `friend` replaces that rank's entry. */
export function field(
  n: number,
  paid: number,
  friend: number,
  friendPayout: number | null,
): Row[] {
  return Array.from({ length: n }, (_, index) => {
    const rank = index + 1;
    return rank === friend
      ? {
          name: "Friend",
          rank,
          points: 100 - rank,
          payout_cents: friendPayout,
        }
      : {
          name: `player${rank}`,
          rank,
          points: 100 - rank,
          payout_cents: rank <= paid ? 1000 : 0,
        };
  });
}

/** The entries of one tie: every name at `rank` with the same points, paying 500 cents up to rank 5. */
export function tie(rank: number, names: string[], points: number): Row[] {
  return names.map((name) => ({
    name,
    rank,
    points,
    payout_cents: rank <= 5 ? 500 : 0,
  }));
}

/** The contest row link whose name matches. */
export function linkFor(name: string) {
  return screen.getByRole("link", { name: new RegExp(name) });
}

/** Waits until the results request was made and its result is in the query cache. */
export async function waitForResultsApplied(queryClient: QueryClient) {
  await vi.waitFor(() =>
    expect(queryClient.getQueryState(["recent-results"])?.status).toBe(
      "success",
    ),
  );
  // React Query notifies observers on a timer, so flush one macrotask for the render.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** Waits until no query is in flight and the result has rendered, so an absence means something. */
export async function settled(client: QueryClient) {
  await vi.waitFor(() => expect(client.isFetching()).toBe(0));
  // React Query notifies observers on a timer, so flush one macrotask for the render.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}
