import { act, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import besideFinal from "../../contract/goldens/upcoming_beside_final.json";
import upcomingOnly from "../../contract/goldens/upcoming_only.json";
import type { Snapshot } from "../lib/types";
import { location, renderLive, stubPhone } from "./liveHarness";

// The producer's goldens: an NBA contest (300700) starting at 23:00Z, alone and beside a final (300500).
const START = Date.parse("2026-10-04T23:00:00Z");
const MINUTE = 60_000;

function golden(source: unknown = besideFinal) {
  const snapshot = structuredClone(source) as Snapshot;
  const final = snapshot.sports.nba?.contests[0];
  // The golden's final starts with the upcoming contest; this one is the night before.
  if (final)
    final.start_time = new Date(START - 24 * 60 * MINUTE).toISOString();
  return snapshot;
}

function clock(minutesToStart: number) {
  vi.useFakeTimers({
    toFake: ["Date", "setInterval", "clearInterval"],
    now: START - minutesToStart * MINUTE,
  });
}

afterEach(() => {
  vi.useRealTimers();
});

const upcoming = () => screen.getByRole("region", { name: "Upcoming contest" });
const tabs = () => screen.queryByRole("navigation", { name: "Contests" });
const selectedTab = () =>
  within(tabs()!).getByRole("link", { current: "page" });

describe("the live page with an upcoming contest", () => {
  it("counts down on Today when the link names the contest", async () => {
    clock(35);
    await renderLive(golden(), "/live/nba?contest=300700");

    expect(selectedTab()).toHaveTextContent("Starts in 35m");
    expect(upcoming()).toHaveTextContent("Upcoming");
    expect(upcoming()).toHaveTextContent("35m");
    expect(upcoming()).toHaveTextContent("NBA $25 Double Up");
    expect(upcoming()).toHaveTextContent("vip_one");
    expect(upcoming()).toHaveTextContent("VIPs last checked");
    expect(
      within(upcoming()).getByRole("link", { name: "DraftKings" }),
    ).toHaveAttribute(
      "href",
      "https://www.draftkings.com/contest/gamecenter/300700#/",
    );
    expect(
      screen.queryByRole("navigation", { name: /live views/i }),
    ).not.toBeInTheDocument();
  });

  it("keeps the final behind its own tab, with its views", async () => {
    clock(600);
    await renderLive(golden(), "/live/nba");

    expect(selectedTab()).toHaveTextContent("Final");
    expect(
      screen.getByRole("group", { name: "Contest state" }),
    ).toHaveTextContent("Final");
    expect(
      screen.getByRole("navigation", { name: /live views/i }),
    ).toBeInTheDocument();

    act(() => {
      within(tabs()!)
        .getByRole("link", { name: /starts in/i })
        .click();
    });
    expect(location()).toBe("/live/nba?tab=upcoming&next=300700");
    expect(upcoming()).toHaveTextContent("10h");
  });

  it("says the data is stale when the feed has stalled", async () => {
    clock(-10);
    const snapshot = golden();
    snapshot.snapshot_at = new Date(START - 60 * MINUTE).toISOString();
    await renderLive(snapshot, "/live/nba?contest=300700");

    expect(upcoming()).toHaveTextContent("Stale data. Last update");
    expect(upcoming()).not.toHaveTextContent("updates by itself");
  });

  it("moves from countdown to waiting to live on a page left open", async () => {
    clock(1);
    const snapshot = golden();
    const client = await renderLive(snapshot, "/live/nba?contest=300700");
    expect(upcoming()).toHaveTextContent("1m");

    act(() => {
      vi.advanceTimersByTime(2 * MINUTE);
    });
    expect(upcoming()).toHaveTextContent("Waiting for first scores");
    expect(selectedTab()).toHaveTextContent("Started");

    // The producer's next snapshot carries the contest under `sports` and drops the entry.
    const contest = snapshot.sports.nba!.contests[0]!;
    Object.assign(contest, {
      contest_id: "300700",
      state: "live",
      completed_at: null,
    });
    snapshot.sports.nba!.primary_contest!.contest_id = "300700";
    delete snapshot.upcoming_contests;
    await act(() => client.refetchQueries({ queryKey: ["snapshot"] }));

    expect(
      await screen.findByRole("navigation", { name: /live views/i }),
    ).toBeInTheDocument();
    expect(tabs()).not.toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Upcoming contest" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/isn’t available/)).not.toBeInTheDocument();
  });

  it("shows an upcoming-only snapshot without tabs, and unavailable views on a phone", async () => {
    clock(3 * 24 * 60);
    stubPhone();
    await renderLive(golden(upcomingOnly), "/live/nba");

    expect(tabs()).not.toBeInTheDocument();
    expect(upcoming()).toHaveTextContent("3d");
    const bar = screen.getByRole("navigation", { name: "Live tabs" });
    for (const name of ["Players", "VIPs", "Trains", "Leverage"]) {
      expect(within(bar).getByRole("link", { name })).toHaveAttribute(
        "aria-disabled",
        "true",
      );
    }
  });

  it("does not call an unread entrant list empty", async () => {
    clock(60);
    const snapshot = golden(upcomingOnly);
    const entry = snapshot.upcoming_contests!.nba!;
    entry.vips = [];
    delete entry.vips_checked_at;
    await renderLive(snapshot, "/live/nba");

    expect(upcoming()).toHaveTextContent("VIPs not checked yet");
    expect(upcoming()).not.toHaveTextContent("No VIPs entered");
  });

  it.each([
    ["a complete", true, "No VIPs entered. VIPs last checked", ""],
    [
      "an incomplete",
      false,
      "No VIPs found yet. VIPs last checked",
      ". The check was incomplete",
    ],
  ])(
    "words an empty list from %s check",
    async (_, complete, before, after) => {
      clock(60);
      const snapshot = golden(upcomingOnly);
      const entry = snapshot.upcoming_contests!.nba!;
      entry.vips = [];
      entry.vips_complete = complete;
      // Read now, so the time shows without a date in every time zone.
      entry.vips_checked_at = new Date().toISOString();
      const checkedAt = new Date().toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      });
      await renderLive(snapshot, "/live/nba");

      expect(
        within(upcoming()).getByText(/VIPs last checked/).textContent,
      ).toBe(`${before} ${checkedAt}${after}`);
    },
  );

  it("says when the link's contest is unavailable and shows the current one", async () => {
    clock(600);
    await renderLive(golden(), "/live/nba?contest=999");

    expect(
      screen.getByText(/The contest in your link isn’t available/),
    ).toHaveTextContent("Showing the current one.");
    expect(
      screen.getByRole("group", { name: "Contest state" }),
    ).toBeInTheDocument();
  });
});
