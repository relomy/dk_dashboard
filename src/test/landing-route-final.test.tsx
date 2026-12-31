import { screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { APP_READY, load, renderApp, stubApi } from "./landingRouteTestKit";

// Days are worded from the reader's clock, so the clock is pinned and the times are local.
async function finalMarker(change: (contest: Contest) => void, now: Date) {
  const snapshot = load();
  snapshot.sports.cfb.contests[0].state = "completed";
  change(snapshot.sports.cfb.contests[0]);
  stubApi(snapshot);
  renderApp("/live/cfb");
  // Over the kit's own pin, before the marker first mounts.
  vi.spyOn(Date, "now").mockReturnValue(now.getTime());
  return screen.findByLabelText(/contest state/i, undefined, APP_READY);
}

type Contest = ReturnType<typeof load>["sports"]["cfb"]["contests"][number];

const local = (day: number, hour: number) => new Date(2026, 9, day, hour);

it("marks a completed primary contest as Final and names the day it started", async () => {
  const marker = await finalMarker(
    (contest) => {
      contest.start_time = local(3, 19).toISOString();
    },
    local(4, 12),
  );

  expect(within(marker).getByText("Final")).toBeInTheDocument();
  expect(marker.querySelector("time")).toHaveTextContent(
    "Last night, Sat Oct 3",
  );
  // The completed contest's standings render in full.
  expect(
    screen.getByRole("navigation", { name: /live views/i }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("complementary", { name: /leverage/i }),
  ).toBeInTheDocument();
});

it("names only the date of a final from before yesterday", async () => {
  const marker = await finalMarker(
    (contest) => {
      contest.start_time = local(1, 19).toISOString();
    },
    local(4, 12),
  );
  expect(marker.querySelector("time")).toHaveTextContent(/^Thu Oct 1$/);
});

it("names the completion's day when the start time is missing", async () => {
  const marker = await finalMarker(
    (contest) => {
      Object.assign(contest, { start_time: null });
      contest.completed_at = local(4, 1).toISOString();
    },
    local(4, 12),
  );
  expect(marker.querySelector("time")).toHaveTextContent(
    "Earlier today, Sun Oct 4",
  );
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
