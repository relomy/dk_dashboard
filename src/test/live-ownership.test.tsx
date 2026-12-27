import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { golf, golfWithCut, PATH } from "./liveGolfTestKit";
import {
  load,
  renderLive,
  setPlayers,
  setVips,
  stubPhone,
} from "./liveHarness";

// The ownership panel leading Players, in each state of the live snapshot.

/** The width `useWidth` assumes in jsdom, which lays nothing out. */
const WIDTH = 328;

/** The parts of a snapshot these tests change. */
interface Editable {
  sports: Record<
    "golf" | "nfl" | "nflshowdown",
    { players: { ownership_pct?: number }[]; contests: { state: string }[] }
  >;
}

const panel = () => screen.getByRole("region", { name: "Ownership" });
const chart = () => within(panel()).getByTestId("ownership-chart");
const axis = () => within(panel()).getByTestId("ownership-axis").textContent;
const bars = () => within(panel()).getAllByTestId("ownership-bar");
const dimmed = () =>
  bars()
    .filter((bar) => bar.dataset.dimmed === "true")
    .map((bar) => bar.dataset.player);
const reading = () =>
  within(panel()).queryByTestId("ownership-reading")?.textContent ?? null;

/** Three players on one game each, 200% owned, with a VIP lineup of three slots, one locked. */
function slate(statuses: Array<string | undefined>): Editable {
  const snapshot = load() as Editable;
  setPlayers(
    snapshot,
    ["Alpha", "Bravo", "Charlie"].map((name, index) => ({
      name,
      ownership_pct: [100, 60, 40][index],
      game_status: statuses[index],
    })),
  );
  setVips(snapshot, [
    {
      key: "v",
      name: "vip",
      liveRows: [
        { is_live: true, player_name: "Alpha", slot: "QB" },
        { is_live: true, player_name: "Bravo", slot: "RB" },
        { is_locked: true, slot: "FLEX" },
      ],
    },
  ]);
  return snapshot;
}

const live = () => slate(["Final", "In-Progress", "FSU@MIZZ 07:30PM ET"]);

/** Points at a share of the chart's width. */
function pointAt(share: number, pointerType: "mouse" | "touch" = "mouse") {
  fireEvent.pointerMove(chart(), {
    pointerType,
    pointerId: 1,
    clientX: share * WIDTH,
  });
}

describe("ownership panel", () => {
  it("leads with what is still to come, at every width", async () => {
    stubPhone();
    await renderLive(live());

    expect(panel()).toHaveTextContent("Games under way");
    expect(panel()).toHaveTextContent("66% to come");
    expect(panel()).toHaveTextContent("3 players");
    expect(axis()).toBe("34% final20% in play13% not started33% not revealed");
    expect(within(panel()).getByTestId("ownership-hidden")).toBeInTheDocument();
    expect(chart()).toHaveAccessibleName(
      "Ownership of 3 players, one bar each: 34% final, 20% in play, 13% not started, 33% not revealed. Most owned: Alpha, 100.0%.",
    );
    expect(screen.getByRole("list", { name: /players/i })).toBeInTheDocument();
  });

  it("claims nothing unrevealed when no slot is locked", async () => {
    const snapshot = live();
    setVips(snapshot, [{ key: "v", name: "vip", players: ["Alpha", "Bravo"] }]);
    await renderLive(snapshot);

    expect(within(panel()).queryByTestId("ownership-hidden")).toBeNull();
    expect(axis()).not.toContain("not revealed");
  });

  it("reads a bar under a hovering mouse, and the hidden block", async () => {
    await renderLive(live());

    pointAt(0.1);
    expect(reading()).toBe("Alpha100.0%, 10.00 pts");
    expect(bars()[0]?.className).toContain("bg-foreground");

    pointAt(0.9);
    expect(reading()).toBe("Revealed at kickoff");

    fireEvent.pointerLeave(chart());
    expect(reading()).toBeNull();
  });

  it("reads a bar under a drag, and lets go of it", async () => {
    await renderLive(live());
    const at = { pointerType: "touch", pointerId: 1 };

    fireEvent.pointerDown(chart(), { ...at, clientX: 0 });
    pointAt(0.4, "touch");
    expect(reading()).toBe("Bravo60.0%, 10.00 pts");

    fireEvent.pointerUp(chart(), at);
    expect(reading()).toBeNull();
  });

  it("dims the bars a filter or a search leaves out", async () => {
    await renderLive(live());
    expect(dimmed()).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: /^Still to play/ }));
    expect(dimmed()).toEqual(["Alpha"]);

    fireEvent.click(screen.getByRole("button", { name: /^All/ }));
    fireEvent.change(
      screen.getByRole("searchbox", { name: /search player or team/i }),
      { target: { value: "bravo" } },
    );
    expect(dimmed()).toEqual(["Alpha", "Charlie"]);
  });

  it("names the Showdown's game", async () => {
    const snapshot = load() as Editable;
    snapshot.sports.nflshowdown = snapshot.sports.nfl;
    setPlayers(
      snapshot,
      [
        {
          name: "Alpha",
          team: "ATL",
          matchup: "at NO",
          game_status: "In Progress",
          time_remaining_minutes: 21,
        },
      ],
      "nflshowdown",
    );
    await renderLive(snapshot, "/live/nflshowdown");

    expect(panel()).toHaveTextContent("ATL at NO, 21m left");
  });

  it("names the most owned when every game is final", async () => {
    const snapshot = slate(["Final", "Final", "Final"]);
    setVips(snapshot, [{ key: "v", name: "vip", players: ["Alpha"] }]);
    await renderLive(snapshot);

    expect(panel()).toHaveTextContent("Most owned, all final");
    expect(panel()).toHaveTextContent("100.0%Alpha");
    expect(panel()).toHaveTextContent("3 players ownedon 1 of 1 VIP");
    expect(axis()).toBe("100% final");
  });

  it("says when the feed has no game status", async () => {
    await renderLive(slate([undefined, undefined, undefined]));

    expect(panel()).toHaveTextContent("Most owned");
    expect(axis()).toBe("Game status isn't in the feed");
    expect(within(panel()).queryByTestId("ownership-hidden")).toBeNull();
  });

  it("says when the feed has no ownership", async () => {
    const snapshot = slate(["Final", "In-Progress", "FSU@MIZZ 07:30PM ET"]);
    for (const row of snapshot.sports.nfl.players) delete row.ownership_pct;
    await renderLive(snapshot);

    // Players with points stay in the pool without ownership.
    expect(panel()).toHaveTextContent("Ownership isn't in the feed");
    expect(within(panel()).getByText("unavailable")).toBeInTheDocument();
    expect(within(panel()).queryByRole("img")).toBeNull();
  });

  it.each([
    ["without a cut", golf],
    ["with a projected cut", golfWithCut],
  ] as const)(
    "never shows golf anything unrevealed, %s",
    async (_name, snapshot) => {
      await renderLive(snapshot(), PATH);

      expect(panel()).toHaveTextContent("Most owned");
      expect(panel()).toHaveTextContent("golfers owned");
      expect(axis()).toBe("Bar height is ownership");
      expect(panel()).not.toHaveTextContent("not revealed");
      expect(within(panel()).queryByTestId("ownership-hidden")).toBeNull();
    },
  );

  it("waits for the start", async () => {
    const snapshot = live();
    snapshot.sports.nfl.contests[0]!.state = "upcoming";
    await renderLive(snapshot);

    expect(panel()).toHaveTextContent("Not started");
    expect(panel()).toHaveTextContent("Ownership opens at kickoff");
    expect(panel()).toHaveTextContent("3 players");
    expect(within(panel()).queryByRole("img")).toBeNull();
  });
});
