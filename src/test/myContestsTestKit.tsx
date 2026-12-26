import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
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
) {
  return {
    contest_id: id,
    sport,
    name,
    start_time: startTime,
    entries,
  };
}

function json(body: unknown, status = 200) {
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
      if (url.includes("/api/results")) {
        return options.results === null
          ? json({ error: { code: "results_not_found", message: "none" } }, 404)
          : json(options.results);
      }
      return json({ error: { code: "not_found", message: "Not found" } }, 404);
    }),
  );
}

export function renderAt(path: string) {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
