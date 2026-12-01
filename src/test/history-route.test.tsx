import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import snapshotFixture from "../../public/mock/snapshots/live-2026-10-03T20-48-31Z.json";
import History from "../routes/History";
import type { Snapshot } from "../lib/types";

vi.mock("../context/ProfileContext", () => ({
  useProfiles: () => ({
    activeProfile: {
      id: "p1",
      name: "Me",
      rules: {},
    },
  }),
}));

function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname}</p>;
}

function getRequestedSnapshotPath(url: string): string | null {
  try {
    return new URL(url, "http://local.test").searchParams.get("path");
  } catch {
    return null;
  }
}

function buildMissingSectionsFixture() {
  const snapshot = structuredClone(snapshotFixture) as unknown as Snapshot;
  const contest = snapshot.sports.cfb.contests[0];
  delete contest.ownership_watchlist;
  contest.train_clusters = [];
  contest.standings = [];
  return snapshot;
}

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

it("resolves timestamp via UTC day manifest and renders snapshot", async () => {
  const missingSectionsFixture = buildMissingSectionsFixture();
  let requestedSnapshotPath: string | null = null;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const requestedPath = getRequestedSnapshotPath(url);

      if (requestedPath === "manifest/2026-02-13.json") {
        return new Response(
          JSON.stringify({
            manifest_version: 1,
            date_utc: "2026-02-13",
            generated_at: "2026-02-13T23:59:55Z",
            snapshots: [
              {
                snapshot_at: "2026-02-13T18:25:00Z",
                path: "snapshots/live-2026-10-03T20-48-31Z-missing-sections.json",
                sports_present: ["nba"],
                contest_counts_by_sport: { nba: 0 },
                state_counts: {},
                sports_status: {
                  nba: { status: "ok", updated_at: "2026-02-13T18:25:00Z" },
                },
              },
            ],
          }),
          { status: 200 },
        );
      }

      requestedSnapshotPath = requestedPath;
      if (
        requestedSnapshotPath !==
        "snapshots/live-2026-10-03T20-48-31Z-missing-sections.json"
      ) {
        return new Response(
          JSON.stringify({ error: "unexpected snapshot path" }),
          { status: 404 },
        );
      }

      return new Response(JSON.stringify(missingSectionsFixture), {
        status: 200,
      });
    }),
  );

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/history/2026-02-13T18-25-00Z"]}>
        <Routes>
          <Route path="/history/:timestamp" element={<History />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  expect(await screen.findByText(/last updated:/i)).toBeInTheDocument();
  expect(requestedSnapshotPath).toBe(
    "snapshots/live-2026-10-03T20-48-31Z-missing-sections.json",
  );
});

it("shows snapshot not found for missing exact match", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            manifest_version: 1,
            date_utc: "2026-02-13",
            generated_at: "2026-02-13T23:59:55Z",
            snapshots: [
              {
                snapshot_at: "2026-02-13T18:20:00Z",
                path: "snapshots/2026-02-13T18-20-00Z.json",
                sports_present: ["nba"],
                contest_counts_by_sport: { nba: 0 },
                state_counts: {},
                sports_status: {
                  nba: { status: "ok", updated_at: "2026-02-13T18:20:00Z" },
                },
              },
            ],
          }),
          { status: 200 },
        ),
    ),
  );

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/history/2026-02-13T18-25-00Z"]}>
        <Routes>
          <Route path="/history/:timestamp" element={<History />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  expect(await screen.findByText(/snapshot not found/i)).toBeInTheDocument();
});

it("renders timeline list from manifest metadata and navigates on item click", async () => {
  const missingSectionsFixture = buildMissingSectionsFixture();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const requestedPath = getRequestedSnapshotPath(url);

      if (url.includes("/api/latest") || url.includes("/mock/latest.json")) {
        return new Response(
          JSON.stringify({
            latest_snapshot_path: "snapshots/live-2026-10-03T20-48-31Z.json",
            snapshot_at: "2026-02-13T18:25:00Z",
            generated_at: "2026-02-13T18:25:07Z",
            available_sports: ["nba", "nfl"],
            manifest_today_path: "manifest/2026-02-13.json",
            manifest_yesterday_path: "manifest/2026-02-12.json",
          }),
          { status: 200 },
        );
      }

      if (requestedPath === "manifest/2026-02-13.json") {
        return new Response(
          JSON.stringify({
            manifest_version: 1,
            date_utc: "2026-02-13",
            generated_at: "2026-02-13T23:59:55Z",
            snapshots: [
              {
                snapshot_at: "2026-02-13T18:25:00Z",
                path: "snapshots/live-2026-10-03T20-48-31Z.json",
                sports_present: ["nba", "nfl"],
                contest_counts_by_sport: { nba: 2, nfl: 1 },
                state_counts: { live: 1, upcoming: 1 },
                sports_status: {
                  nba: { status: "ok", updated_at: "2026-02-13T18:25:00Z" },
                  nfl: { status: "stale", updated_at: "2026-02-13T18:20:00Z" },
                },
              },
              {
                snapshot_at: "2026-02-13T18:20:00Z",
                path: "snapshots/2026-02-13T18-20-00Z.json",
                sports_present: ["nba"],
                contest_counts_by_sport: { nba: 1 },
                state_counts: { completed: 1 },
                sports_status: {
                  nba: { status: "ok", updated_at: "2026-02-13T18:20:00Z" },
                },
              },
            ],
          }),
          { status: 200 },
        );
      }

      if (requestedPath === "manifest/2026-02-12.json") {
        return new Response(
          JSON.stringify({
            manifest_version: 1,
            date_utc: "2026-02-12",
            generated_at: "2026-02-12T23:59:55Z",
            snapshots: [
              {
                snapshot_at: "2026-02-12T23:55:00Z",
                path: "snapshots/2026-02-12T23-55-00Z.json",
                sports_present: ["nfl"],
                contest_counts_by_sport: { nfl: 3 },
                state_counts: { live: 2 },
                sports_status: {
                  nfl: {
                    status: "error",
                    updated_at: "2026-02-12T23:50:00Z",
                    error: "bad feed",
                  },
                },
              },
            ],
          }),
          { status: 200 },
        );
      }

      return new Response(JSON.stringify(missingSectionsFixture), {
        status: 200,
      });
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
          <Route path="/history/:timestamp" element={<History />} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );

  expect(
    await screen.findByRole("heading", { name: /history/i }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: /load yesterday/i }),
  ).toBeInTheDocument();
  expect(screen.getByText(/sports: nba, nfl/i)).toBeInTheDocument();

  // One timestamp link per snapshot in the timeline.
  const list = screen.getByRole("list", { name: "Snapshots" });
  expect(within(list).getAllByRole("link")).toHaveLength(2);

  fireEvent.change(screen.getByLabelText(/sport filter/i), {
    target: { value: "nfl" },
  });
  expect(within(list).getAllByRole("link")).toHaveLength(1);

  fireEvent.change(screen.getByLabelText(/sport filter/i), {
    target: { value: "all" },
  });
  fireEvent.change(screen.getByLabelText(/state filter/i), {
    target: { value: "live" },
  });
  expect(within(list).getAllByRole("link")).toHaveLength(1);

  fireEvent.change(screen.getByLabelText(/state filter/i), {
    target: { value: "all" },
  });
  fireEvent.click(screen.getByRole("button", { name: /load yesterday/i }));
  expect(await screen.findByText(/sports: nfl/i)).toBeInTheDocument();

  const firstItemLink = within(list).getAllByRole("link")[0];
  // Each snapshot is reachable from the keyboard through its timestamp link.
  firstItemLink.focus();
  expect(firstItemLink).toHaveFocus();
  fireEvent.click(firstItemLink);

  expect(screen.getByTestId("location")).toHaveTextContent(
    "/history/2026-02-13T18-25-00Z",
  );
});
