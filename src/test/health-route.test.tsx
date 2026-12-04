import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import snapshotFixture from "../../public/mock/snapshots/live-2026-10-03T20-48-31Z.json";
import Health from "../routes/Health";
import type { Snapshot } from "../lib/types";
import { SNAPSHOT_STALE_AFTER_SECONDS } from "../lib/pollInterval";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function buildHealthFixture() {
  const snapshot = structuredClone(snapshotFixture) as unknown as Snapshot;
  snapshot.sports.golf.status = "stale";
  return snapshot;
}

it("shows snapshot age and per-sport status from latest+snapshot", async () => {
  const healthFixture = buildHealthFixture();
  const now = Date.parse("2026-10-04T12:00:00Z");
  vi.spyOn(Date, "now").mockReturnValue(now);
  healthFixture.generated_at = new Date(
    now - SNAPSHOT_STALE_AFTER_SECONDS * 1000,
  ).toISOString();
  healthFixture.snapshot_at = new Date(now - 15 * 60 * 1000).toISOString();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);

      if (url.includes("/api/latest") || url.includes("/mock/latest.json")) {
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

      return new Response(JSON.stringify(healthFixture), { status: 200 });
    }),
  );

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/health"]}>
        <Routes>
          <Route path="/health" element={<Health />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  expect(await screen.findByText(/snapshot age/i)).toBeInTheDocument();
  expect(screen.getByText("15m 0s")).toBeInTheDocument();
  expect(screen.getByText(/seconds/i)).toBeInTheDocument();
  const details = within(screen.getByRole("table"));
  expect(details.getByText(/cfb/i)).toBeInTheDocument();
  expect(details.getAllByText("Fresh").length).toBeGreaterThan(0);
  expect(
    screen.getByText(
      "Sport statuses include age-based freshness for live contests.",
    ),
  ).toBeInTheDocument();
  expect(screen.queryByText("Snapshot is stale")).not.toBeInTheDocument();
  expect(details.getByText(/golf/i)).toBeInTheDocument();

  // The stale sport is also called out in the "Needs attention" list.
  const attention = within(
    screen.getByRole("region", { name: /needs attention/i }),
  );
  expect(attention.getByText(/golf/i)).toBeInTheDocument();
  expect(attention.getByText("Stale")).toBeInTheDocument();
  expect(attention.queryByText(/cfb/i)).not.toBeInTheDocument();
});

it("marks live sports stale when the snapshot exceeds the threshold", async () => {
  const healthFixture = buildHealthFixture();
  const now = Date.parse("2026-10-04T12:00:00Z");
  vi.spyOn(Date, "now").mockReturnValue(now);
  healthFixture.generated_at = new Date(now - 21 * 60 * 1000).toISOString();
  healthFixture.snapshot_at = new Date(now - 21 * 60 * 1000).toISOString();
  healthFixture.sports.golf.status = "ok";
  healthFixture.sports.golf.contests[0].state = "live";
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (input: RequestInfo | URL) =>
        new Response(
          JSON.stringify(
            String(input).includes("/api/latest")
              ? { latest_snapshot_path: "snapshots/live.json" }
              : healthFixture,
          ),
          { status: 200 },
        ),
    ),
  );

  renderHealth();

  expect(await screen.findByText("Snapshot is stale")).toBeInTheDocument();
  expect(
    screen.getByText(
      "Sport statuses include age-based freshness for live contests.",
    ),
  ).toBeInTheDocument();
  expect(
    within(screen.getByRole("row", { name: /golf/i })).getByText("Stale"),
  ).toBeInTheDocument();
});

it.each(["completed", "empty"] as const)(
  "does not mark a three-hour-old snapshot stale with %s contests",
  async (state) => {
    const healthFixture = buildHealthFixture();
    const now = Date.parse("2026-10-04T12:00:00Z");
    vi.spyOn(Date, "now").mockReturnValue(now);
    healthFixture.generated_at = new Date(
      now - 3 * 60 * 60 * 1000,
    ).toISOString();
    healthFixture.snapshot_at = healthFixture.generated_at;
    for (const sport of Object.values(healthFixture.sports)) {
      if (state === "empty") sport.contests = [];
      else for (const contest of sport.contests) contest.state = state;
    }
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async (input: RequestInfo | URL) =>
          new Response(
            JSON.stringify(
              String(input).includes("/api/latest")
                ? { latest_snapshot_path: "snapshots/live.json" }
                : healthFixture,
            ),
            { status: 200 },
          ),
      ),
    );
    renderHealth();
    expect(await screen.findByText("3h 0m")).toBeInTheDocument();
    expect(screen.queryByText("Snapshot is stale")).not.toBeInTheDocument();
  },
);

function stubUnsupported(version: unknown) {
  const envelope: Record<string, unknown> = {
    snapshot_at: "2026-10-03T20:48:31Z",
    generated_at: "2026-10-03T20:48:31Z",
    sports: {},
  };
  if (version !== undefined) envelope.schema_version = version;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (input: RequestInfo | URL) =>
        new Response(
          JSON.stringify(
            String(input).includes("/api/latest")
              ? { latest_snapshot_path: "snapshots/old.json" }
              : envelope,
          ),
          { status: 200 },
        ),
    ),
  );
}

function renderHealth() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/health"]}>
        <Routes>
          <Route path="/health" element={<Health />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it("shows the shared unsupported message", async () => {
  stubUnsupported(2);
  renderHealth();
  expect(
    await screen.findByText("Unsupported snapshot schema version: 2."),
  ).toBeInTheDocument();
  expect(screen.queryByText(/snapshot age/i)).not.toBeInTheDocument();
});

it("refreshes by re-requesting the Latest pointer, not by re-downloading an unchanged snapshot", async () => {
  const requests: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      requests.push(url);
      return new Response(
        JSON.stringify(
          url.includes("/api/latest")
            ? { latest_snapshot_path: "snapshots/old.json" }
            : buildHealthFixture(),
        ),
        { status: 200 },
      );
    }),
  );
  renderHealth();
  await screen.findByText(/snapshot age/i);
  const count = (fragment: string) =>
    requests.filter((url) => url.includes(fragment)).length;
  expect(count("/api/latest")).toBe(1);
  expect(count("/api/snapshot")).toBe(1);

  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));

  await waitFor(() => expect(count("/api/latest")).toBe(2));
  expect(count("/api/snapshot")).toBe(1);
});

it("says a failed Refresh failed while keeping the cached data, and clears it once a Refresh succeeds", async () => {
  let latestStatus = 200;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) =>
      String(input).includes("/api/latest")
        ? new Response(
            JSON.stringify({ latest_snapshot_path: "snapshots/old.json" }),
            { status: latestStatus },
          )
        : new Response(JSON.stringify(buildHealthFixture()), { status: 200 }),
    ),
  );
  renderHealth();
  await screen.findByText(/snapshot age/i);
  expect(screen.queryByRole("status")).not.toBeInTheDocument();

  latestStatus = 500;
  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));

  expect(await screen.findByRole("status")).toHaveTextContent(
    "Refresh failed: Request failed (500)",
  );
  expect(screen.getByText("snapshots/old.json")).toBeInTheDocument();
  expect(screen.getByRole("table")).toBeInTheDocument();

  latestStatus = 200;
  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));

  await waitFor(() =>
    expect(screen.queryByRole("status")).not.toBeInTheDocument(),
  );
  expect(screen.getByText("snapshots/old.json")).toBeInTheDocument();
});
