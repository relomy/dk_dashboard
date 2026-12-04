import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, it, vi } from "vitest";
import History from "../routes/History";

vi.mock("../context/ProfileContext", () => ({
  useProfiles: () => ({ activeProfile: { id: "p1", name: "Me", rules: {} } }),
}));

function getRequestedSnapshotPath(url: string): string | null {
  try {
    return new URL(url, "http://local.test").searchParams.get("path");
  } catch {
    return null;
  }
}

it("shows a failed Load yesterday request and clears the message after it succeeds", async () => {
  let yesterdayRequests = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const path = getRequestedSnapshotPath(url);
      if (url.includes("/api/latest")) {
        return new Response(
          JSON.stringify({
            latest_snapshot_path: "snapshots/latest.json",
            snapshot_at: "2026-02-13T18:25:00Z",
            manifest_today_path: "manifest/2026-02-13.json",
            manifest_yesterday_path: "manifest/2026-02-12.json",
          }),
          { status: 200 },
        );
      }
      if (path === "manifest/2026-02-12.json" && ++yesterdayRequests <= 2) {
        return new Response(JSON.stringify({ error: "unavailable" }), {
          status: 500,
        });
      }
      return new Response(
        JSON.stringify({
          manifest_version: 1,
          date_utc: "2026-02-13",
          generated_at: "2026-02-13T23:59:55Z",
          snapshots: [
            {
              snapshot_at: "2026-02-13T18:25:00Z",
              path: "snapshots/today.json",
              sports_present: ["nba"],
              contest_counts_by_sport: { nba: 1 },
              state_counts: {},
              sports_status: {},
            },
          ],
        }),
        { status: 200 },
      );
    }),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/history"]}>
        <Routes>
          <Route path="/history" element={<History />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  expect(await screen.findByText(/sports: nba/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /load yesterday/i }));
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Load yesterday failed: Request failed (500)",
  );
  expect(screen.getByText(/sports: nba/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /load yesterday/i }));
  await waitFor(() =>
    expect(screen.queryByRole("status")).not.toBeInTheDocument(),
  );
});
