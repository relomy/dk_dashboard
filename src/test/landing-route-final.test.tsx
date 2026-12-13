import { screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { APP_READY, load, renderApp, stubApi } from "./landingRouteTestKit";

it("marks a completed primary contest as Final with its start time on Live", async () => {
  const snapshot = load();
  snapshot.sports.cfb.contests[0].state = "completed";
  stubApi(snapshot);
  renderApp("/live/cfb");

  const marker = await screen.findByLabelText(
    /contest state/i,
    undefined,
    APP_READY,
  );
  expect(within(marker).getByText("Final")).toBeInTheDocument();
  expect(within(marker).queryByText(/started/i)).not.toBeInTheDocument();
  expect(marker.querySelector("time")).toHaveAttribute(
    "datetime",
    "2026-10-03T16:00:00Z",
  );
  // Age is measured to the snapshot's time (20:48:31Z), not the wall clock.
  expect(within(marker).getByText(/4h ago/)).toBeInTheDocument();
  // The completed contest's standings render in full.
  expect(
    screen.getByRole("navigation", { name: /live views/i }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("complementary", { name: /leverage/i }),
  ).toBeInTheDocument();
});

it("shows the completion time on the Final marker when the snapshot has one", async () => {
  const snapshot = load();
  snapshot.sports.cfb.contests[0].state = "completed";
  snapshot.sports.cfb.contests[0].completed_at = "2026-10-03T20:30:00Z";
  stubApi(snapshot);
  renderApp("/live/cfb");

  const marker = await screen.findByLabelText(
    /contest state/i,
    undefined,
    APP_READY,
  );
  expect(within(marker).queryByText(/finished/i)).not.toBeInTheDocument();
  expect(marker.querySelector("time")).toHaveAttribute(
    "datetime",
    "2026-10-03T20:30:00Z",
  );
  expect(within(marker).getByText(/18m ago/)).toBeInTheDocument();
});

it("measures the Final age to the current time when the snapshot time is unusable", async () => {
  const snapshot = load();
  snapshot.sports.cfb.contests[0].state = "completed";
  snapshot.snapshot_at = "not a date";
  stubApi(snapshot);
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-10-04T01:00:00Z") });
  try {
    renderApp("/live/cfb");
    const marker = await screen.findByLabelText(
      /contest state/i,
      undefined,
      APP_READY,
    );
    expect(within(marker).getByText(/9h ago/)).toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

it.each(["players", "vips", "trains", "leverage"])(
  "renders a completed contest on the %s view without errors",
  async (view) => {
    const snapshot = load();
    snapshot.sports.cfb.contests[0].state = "completed";
    stubApi(snapshot);
    const error = vi.spyOn(console, "error");
    renderApp(`/live/cfb?view=${view}`);

    expect(
      await screen.findByLabelText(/contest state/i, undefined, APP_READY),
    ).toBeInTheDocument();
    expect(screen.queryByText(/something went wrong/i)).not.toBeInTheDocument();
    expect(error).not.toHaveBeenCalled();
  },
);

it.each(["live", "upcoming", "cancelled"] as const)(
  "does not mark a %s primary contest as Final",
  async (state) => {
    const snapshot = load();
    snapshot.sports.cfb.contests[0].state = state;
    stubApi(snapshot);
    renderApp("/live/cfb");

    await screen.findByRole("heading", { name: /live: cfb/i }, APP_READY);
    // Player game statuses also read "Final", so the contest's own marker is found by its label.
    expect(screen.queryByLabelText(/contest state/i)).not.toBeInTheDocument();
  },
);
