import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { memoryStorage } from "../lib/__tests__/shiftsTestKit";
import { writeLastViewedSport } from "../lib/landing";
import { load } from "./liveHarness";

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

function Path() {
  return <output data-testid="path">{useLocation().pathname}</output>;
}

function renderApp(
  role: "owner" | "friend",
  path: string,
  latestStatus: () => number = () => 200,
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
              role,
              must_change_password: false,
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/latest")) {
        return new Response(
          JSON.stringify({
            latest_snapshot_path: "snapshots/live.json",
            snapshot_at: "2026-10-04T18:41:34Z",
            generated_at: "2026-10-04T18:41:34Z",
            available_sports: ["golf", "nfl"],
            manifest_today_path: "manifest/2026-10-04.json",
          }),
          { status: latestStatus() },
        );
      }
      if (url.includes("/api/snapshot"))
        return new Response(JSON.stringify(load()), { status: 200 });
      return new Response(
        JSON.stringify({ error: { code: "not_found", message: "Not found" } }),
        { status: 404 },
      );
    }),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
        <Path />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

describe("/shifts/:sport", () => {
  it("shows the Shifts page to an owner inside the app shell", async () => {
    renderApp("owner", "/shifts/nfl");
    expect(await screen.findByRole("heading", { name: "Shifts" })).toBeTruthy();
    expect(screen.getByText("DK/LIVE")).toBeTruthy();
    expect(await screen.findByText(/nothing has moved since/i)).toBeTruthy();
    expect(screen.queryByRole("tab")).toBeNull();
  });

  it("shows the Shifts page to a friend inside the app shell", async () => {
    renderApp("friend", "/shifts/nfl");
    expect(await screen.findByText(/nothing has moved since/i)).toBeTruthy();
  });

  it("keeps the Shifts page and the shell when a later Latest pointer refetch fails", async () => {
    let status = 200;
    const client = renderApp("owner", "/shifts/nfl", () => status);
    await screen.findByText(/nothing has moved since/i);
    expect(screen.getByRole("link", { name: /golf/i })).toBeInTheDocument();

    status = 500;
    await act(async () => {
      await client.refetchQueries({ queryKey: ["latest"] });
    });
    // react-query notifies observers on a timer, so let the failed state reach the screen before asserting.
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(client.getQueryState(["latest"])?.status).toBe("error");
    expect(screen.getByRole("heading", { name: "Shifts" })).toBeInTheDocument();
    expect(screen.getByText(/nothing has moved since/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /golf/i })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /^Shifts, .*cash crossings?$/ }),
    ).toBeInTheDocument();
  });

  it("follows the sport in the address from an old Timeline address", async () => {
    vi.stubGlobal("localStorage", memoryStorage());
    writeLastViewedSport("golf");
    renderApp("friend", "/shifts/nfl/timeline");
    const entry = await screen.findByRole("link", { name: /^Shifts, / });
    expect(entry.getAttribute("href")).toBe("/shifts/nfl");
  });

  it("opens the same sport's Summary from an old Timeline address", async () => {
    renderApp("friend", "/shifts/nfl/timeline");
    expect(await screen.findByText(/nothing has moved since/i)).toBeTruthy();
    expect(screen.getByTestId("path")).toHaveTextContent(/^\/shifts\/nfl$/);
  });
});
