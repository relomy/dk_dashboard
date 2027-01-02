import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, vi } from "vitest";
import App from "../App";
import { json } from "./myContestsTestKit";

/** What the stubbed API holds and how it misbehaves; reset after each test. */
export const server = {
  saved: null as string | null,
  loadFails: false,
  saveFails: false,
  results: null as unknown,
};

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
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
      if (url.includes("/api/auth/csrf")) {
        return json({ csrf_token: "csrf_1" });
      }
      if (url.includes("/api/account/draftkings-username")) {
        if (init?.method === "POST" ? server.saveFails : server.loadFails) {
          return json(
            { error: { code: "internal", message: "Server error" } },
            500,
          );
        }
        if (init?.method === "POST") {
          const body = JSON.parse(String(init.body)) as {
            draftkings_username: string | null;
          };
          server.saved = body.draftkings_username?.trim() || null;
        }
        return json({
          draftkings_username: server.saved,
          login_username: "friend",
          effective_username: server.saved ?? "friend",
        });
      }
      if (url.includes("/api/results")) {
        return server.results === null
          ? json({ error: { code: "results_not_found", message: "none" } }, 404)
          : json(server.results);
      }
      return json({ error: { code: "not_found", message: "Not found" } }, 404);
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Object.assign(server, {
    saved: null,
    loadFails: false,
    saveFails: false,
    results: null,
  });
});

export function renderSettings() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/settings"]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return queryClient;
}

export const field = () => screen.findByLabelText("DraftKings username");
export const button = (name: string) => screen.queryByRole("button", { name });

/** A results file with one finished contest for each entry name. */
export const resultsWith = (...names: string[]) => ({
  schema_version: 1,
  contests: names.map((name, index) => ({
    contest_id: `c${index}`,
    sport: "NFL",
    name: "NFL Sunday",
    start_time: "2026-10-04T17:00:00Z",
    entries: [{ name, rank: 1, points: 10, payout_cents: null }],
  })),
});

/** Holds back the username endpoint's answers to `method` until released, one at a time. */
export function heldResponses(method: "GET" | "POST") {
  const answer = vi.mocked(fetch).getMockImplementation()!;
  const waiting: Array<() => void> = [];
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    if (
      String(input).includes("/api/account/draftkings-username") &&
      (init?.method ?? "GET") === method
    )
      await new Promise<void>((resolve) => waiting.push(resolve));
    return answer(input, init);
  });
  return {
    count: () => waiting.length,
    release: async () => {
      await act(async () => {
        waiting.shift()?.();
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
    },
  };
}
