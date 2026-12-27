/* oxlint-disable react/only-export-components -- a test helper, never hot-reloaded */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { vi } from "vitest";
import full from "../../public/mock/results/replay/900000001.json";
import partial from "../../public/mock/results/replay/900000003.json";
import App from "../App";
import { json } from "./myContestsTestKit";

/** Three VIPs over a full Sunday (see PRODUCER_FIXTURE.md). */
export const fullReplay = () => structuredClone(full);
/** Stops early, misses snapshots, has no entry count and ends level. */
export const partialReplay = () => structuredClone(partial);

/** Stubs fetch: each call to `/api/replay` takes the next response, repeating the last. */
export function stubReplay(...responses: Array<() => Response>) {
  let calls = 0;
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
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
    if (url.includes("/api/replay")) {
      const next = responses[Math.min(calls, responses.length - 1)];
      calls += 1;
      if (next) return next();
    }
    return json({ error: { code: "not_found", message: "Not found" } }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function Search() {
  return <output data-testid="search">{useLocation().search}</output>;
}

export const search = () => screen.getByTestId("search").textContent;
export const slider = () => screen.getByRole("slider");
export const said = () => slider().getAttribute("aria-valuetext");

export function renderReplay(query = "", contestId = "900000001") {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter
        initialEntries={[`/my-contests/${contestId}/replay${query}`]}
      >
        <App />
        <Search />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
