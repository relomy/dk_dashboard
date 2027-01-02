import { act, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import snapshotFixture from "../../public/mock/snapshots/live-2026-10-03T20-48-31Z.json";
import { renderApp, sportsSnapshot, stubApi } from "./appShellTestKit";

describe("sport tabs", () => {
  it("changes live sport tabs from Fresh to Stale as the snapshot ages", async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      now: new Date("2026-10-03T20:48:31Z"),
    });
    const snapshot = structuredClone(sportsSnapshot);
    snapshot.snapshot_at = "2026-10-03T20:48:31Z";
    for (const sport of Object.values(snapshot.sports)) {
      sport.contests[0]!.state = "live";
    }
    stubApi("friend", snapshot);
    renderApp("/settings", Date.now() + 19 * 60_000 + 59_000);

    const tabs = await screen.findByRole("navigation", { name: /sports/i });
    const nba = await within(tabs).findByRole("link", { name: /nba/i });
    expect(nba).toHaveAccessibleName(/fresh/i);

    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(nba).toHaveAccessibleName(/stale/i);
  });

  it("lists the snapshot sports, links each to its Live view and shows its Status", async () => {
    stubApi("friend");
    renderApp("/settings");

    const tabs = await screen.findByRole("navigation", { name: /sports/i });
    const nba = await within(tabs).findByRole("link", { name: /nba/i });
    const nfl = within(tabs).getByRole("link", { name: /nfl/i });
    const mlb = within(tabs).getByRole("link", { name: /mlb/i });

    expect(within(tabs).getAllByRole("link")).toHaveLength(3);
    expect(nba).toHaveAttribute("href", "/live/nba");
    expect(nfl).toHaveAttribute("href", "/live/nfl");
    expect(mlb).toHaveAttribute("href", "/live/mlb");
    expect(nba).toHaveAccessibleName(/fresh/i);
    expect(nfl).toHaveAccessibleName(/stale/i);
    expect(mlb).toHaveAccessibleName(/error/i);
  });

  it("names the Early and Afternoon slates and leaves other tabs as their keys", async () => {
    const { nfl } = sportsSnapshot.sports;
    stubApi("friend", {
      ...sportsSnapshot,
      sports: {
        nfl,
        nflearly: nfl,
        nflafternoon: nfl,
        nflshowdown: nfl,
        nba: nfl,
      },
    });
    renderApp("/settings");

    const tabs = await screen.findByRole("navigation", { name: /sports/i });
    await within(tabs).findByRole("link", { name: /nba/i });
    expect(
      within(tabs)
        .getAllByRole("link")
        .map((link) => [link.getAttribute("href"), link.textContent]),
    ).toEqual([
      ["/live/nfl", "nflStale"],
      ["/live/nflearly", "NFL EarlyStale"],
      ["/live/nflafternoon", "NFL AfternoonStale"],
      ["/live/nflshowdown", "nflshowdownStale"],
      ["/live/nba", "nbaStale"],
    ]);
  });

  it("marks the sport being viewed as current", async () => {
    stubApi("friend");
    renderApp("/live/nfl");

    const tabs = await screen.findByRole("navigation", { name: /sports/i });
    expect(
      await within(tabs).findByRole("link", { name: /nfl/i }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      within(tabs).getByRole("link", { name: /nba/i }),
    ).not.toHaveAttribute("aria-current");
  });

  it("shows no sport tabs when the snapshot has no sports", async () => {
    stubApi("friend", { ...snapshotFixture, sports: {} });
    renderApp("/settings");

    expect(
      await screen.findByRole("button", { name: /user menu/i }),
    ).toBeInTheDocument();
    await vi.waitFor(() => {
      expect(
        vi
          .mocked(globalThis.fetch)
          .mock.calls.some(([input]) =>
            String(input).includes("/api/snapshot"),
          ),
      ).toBe(true);
    });
    expect(
      within(
        screen.getByRole("navigation", { name: /sports/i }),
      ).queryAllByRole("link"),
    ).toHaveLength(0);
  });
});
