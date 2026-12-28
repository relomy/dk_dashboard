import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import full from "../../public/mock/snapshots/live-mock-crowd.json";
import outliers from "../../public/mock/snapshots/live-mock-crowd-outliers.json";
import Live from "../routes/Live";
import {
  contestOf,
  renderLive,
  stubPhone,
  vipOf,
  type Json,
} from "./liveHarness";
import { position } from "./livePanelTestKit";

/* oxlint-disable typescript/no-unsafe-assignment, typescript/no-unsafe-member-access, typescript/no-unsafe-call -- Fixtures are reshaped as raw JSON. */

const VIPS = "/live/nfl?view=vips";
const copy = (): Json => structuredClone(outliers);
const HIGHER = "Show 3 higher scores";
const BACK = "Zoom in to the cash line";

const button = (name: string | RegExp) =>
  screen.queryByRole("button", { name });
const zoomButton = () => button(/higher scores|cash line/);
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const tab = (name: RegExp) =>
  fireEvent.click(
    within(screen.getByRole("navigation", { name: /^vips$/i })).getByRole(
      "link",
      { name },
    ),
  );

/** The rank read by a drag to the crowd's right edge. */
function rankAtRightEdge() {
  const field = screen.getByTestId("crowd-field");
  const at = { pointerType: "touch", pointerId: 1, clientY: 120 };
  fireEvent.pointerDown(field, { ...at, clientX: 10 });
  fireEvent.pointerMove(field, { ...at, clientX: 400 });
  const read = [...position().querySelectorAll("span")].find((span) =>
    span.textContent?.includes("would be"),
  );
  const rank = read?.textContent?.split("would be ")[1];
  fireEvent.pointerUp(field, { ...at, clientX: 400 });
  return rank;
}

const pinPlaces = () =>
  screen.getAllByTestId("crowd-pin").map((pin) => pin.style.transform);

/** Reports a phone, with or without reduced motion. */
function stubMotion(allowed: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width") || (allowed && /motion/.test(query)),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

/**
 * Renders the Live route over a feed that serves `snapshot` as it stands. `refresh` publishes it again
 * under a new path, as the producer does: a snapshot already fetched is never fetched again.
 */
async function renderFeed(snapshot: Json, sports = ["nfl"]) {
  let published = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) =>
      Response.json(
        String(input).includes("/api/latest")
          ? {
              latest_snapshot_path: `snapshots/zoom-${published}.json`,
              snapshot_at: snapshot.snapshot_at,
              generated_at: snapshot.snapshot_at,
              available_sports: sports,
              manifest_today_path: "manifest/today.json",
            }
          : snapshot,
      ),
    ),
  );
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[VIPS]}>
        <Link to="/live/cfb?view=vips">other sport</Link>
        <Routes>
          <Route path="/live/:sport" element={<Live />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole("img", { name: /maple_run/ });
  return async (edit: () => void) => {
    edit();
    published++;
    await act(() => client.refetchQueries({ queryKey: ["latest"] }));
  };
}

describe("the phone's crowd zoom", () => {
  it("opens zoomed and switches to the full range and back", async () => {
    stubPhone();
    await renderLive(copy(), VIPS);

    expect(button(HIGHER)).toHaveTextContent("3 higher");
    expect(position()).toHaveTextContent(/below.*cash 128\.02.*above/);
    expect(rankAtRightEdge()).toBe("#4");

    press(HIGHER);

    expect(button(BACK)).toHaveTextContent("Zoom in");
    expect(rankAtRightEdge()).toBe("#1");

    press(BACK);

    expect(button(HIGHER)).toBeInTheDocument();
  });

  it("opens on the full range with no button where zooming would not help", async () => {
    stubPhone();
    await renderLive(structuredClone(full), VIPS);

    expect(zoomButton()).toBeNull();
    expect(rankAtRightEdge()).toBe("#1");
  });

  it("does not zoom from tablets up", async () => {
    await renderLive(copy(), VIPS);

    expect(zoomButton()).toBeNull();
    expect(rankAtRightEdge()).toBe("#1");
  });

  it.each([
    {
      name: "without a cash line",
      edit: (contest: Json) => {
        contest.live_metrics = {};
        delete contest.metrics.distance_to_cash;
      },
    },
    {
      name: "before the start",
      edit: (contest: Json) => {
        contest.state = "upcoming";
      },
    },
  ])("does not zoom $name", async ({ edit }) => {
    stubPhone();
    const snapshot = copy();
    edit(contestOf(snapshot));
    await renderLive(snapshot, VIPS);

    expect(zoomButton()).toBeNull();
  });

  it("drops the button for a selected VIP too far up to zoom past", async () => {
    stubPhone();
    const snapshot = copy();
    vipOf(snapshot, "tallgrass").points = 260;
    await renderLive(snapshot, VIPS);
    expect(zoomButton()).toBeInTheDocument();

    tab(/tallgrass/);

    expect(zoomButton()).toBeNull();

    tab(/maple_run/);

    expect(button(/higher scores/)).toBeInTheDocument();
  });

  it("keeps the full range through a refresh and a VIP switch", async () => {
    stubPhone();
    const snapshot = copy();
    const refresh = await renderFeed(snapshot);
    press(HIGHER);

    await refresh(() => {
      vipOf(snapshot, "maple_run").points = 142.5;
    });
    await screen.findByText("142.50");
    expect(button(BACK)).toBeInTheDocument();
    tab(/nightjar/);

    expect(position()).toHaveTextContent("98.20");
    expect(button(BACK)).toBeInTheDocument();
  });

  it("keeps the choice on the Trains view", async () => {
    stubPhone();
    await renderLive(copy(), VIPS);
    press(HIGHER);

    fireEvent.click(screen.getByRole("link", { name: "Trains" }));

    expect(button(BACK)).toBeInTheDocument();
  });

  it("goes back to zoomed for another contest", async () => {
    stubPhone();
    const snapshot = copy();
    const refresh = await renderFeed(snapshot);
    press(HIGHER);

    await refresh(() => {
      contestOf(snapshot).contest_id = "another";
      snapshot.sports.nfl.primary_contest.contest_id = "another";
      snapshot.sports.nfl.primary_contest.contest_key = "nfl:another";
    });

    expect(
      await screen.findByRole("button", { name: HIGHER }),
    ).toBeInTheDocument();
  });

  it("goes back to zoomed after a change of sport", async () => {
    stubPhone();
    const snapshot = copy();
    snapshot.sports.cfb = structuredClone(snapshot.sports.nfl);
    await renderFeed(snapshot, ["cfb", "nfl"]);
    press(HIGHER);

    fireEvent.click(screen.getByRole("link", { name: "other sport" }));

    expect(
      await screen.findByRole("button", { name: HIGHER }),
    ).toBeInTheDocument();
  });

  it.each([
    { motion: "reduced motion", allowed: false },
    { motion: "motion", allowed: true },
  ])("moves the pins with $motion", async ({ allowed }) => {
    stubMotion(allowed);
    await renderLive(copy(), VIPS);
    const zoomed = pinPlaces();

    press(HIGHER);

    // Allowed to move, they are still where they set out from in the first frame.
    if (allowed) expect(pinPlaces()).toEqual(zoomed);
    else expect(pinPlaces()).not.toEqual(zoomed);
  });
});
