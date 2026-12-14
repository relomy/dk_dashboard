import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  load,
  renderLive,
  setPlayers,
  setVips,
  type Json,
} from "./liveHarness";
import nbaGolden from "../../contract/goldens/completed_nba.json";

// The shared two-line lineup card on the VIPs and Trains views, for NBA and NFL. Each case is hand-built
// so the live, final and pre-game cards sit side by side with and without a stat line.

const LIVE = {
  name: "Live Guy",
  game_status: "In Progress",
  fantasy_points: 12.5,
  rt_projection: 20,
  time_remaining_minutes: 21.5,
  stats_text: "2 TD",
  ownership_pct: 31.5,
  value: 4.5,
};
const FINAL = {
  name: "Final Guy",
  game_status: "Final",
  fantasy_points: 30,
  ownership_pct: 55,
  value: 6.5,
};
const PRE = {
  name: "Later Guy",
  game_status: "FSU@MIZZ 07:30PM ET",
  fantasy_points: 0,
  ownership_pct: 12,
  value: 0,
};

function cardOf(name: string) {
  const found = screen
    .getAllByRole("listitem")
    .find((item) => within(item).queryByText(name));
  if (!found) throw new Error(`No lineup card for ${name}`);
  return found;
}

function build(snapshot: Json, sport: string, slots: string[]) {
  setPlayers(snapshot, [LIVE, FINAL, PRE], sport);
  setVips(
    snapshot,
    [
      {
        key: "vip-a",
        name: "First VIP",
        liveRows: [LIVE, FINAL, PRE].map((player, index) => ({
          slot: slots[index],
          player_name: player.name,
          salary: 5000,
          player_key: `test:${index}`,
        })),
      },
    ],
    sport,
  );
}

describe.each([
  {
    sport: "nfl",
    slots: ["QB", "RB", "WR"],
    snapshot: () => load(),
  },
  {
    sport: "nba",
    slots: ["PG", "C", "UTIL"],
    snapshot: () => structuredClone(nbaGolden) as Json,
  },
])("lineup card ($sport)", ({ sport, slots, snapshot: makeSnapshot }) => {
  const [liveSlot, finalSlot, preSlot] = slots;

  it("renders the exact text of a live, a final and a pre-game card on the VIPs view", async () => {
    const snapshot = makeSnapshot();
    build(snapshot, sport, slots);
    await renderLive(snapshot, `/live/${sport}?view=vips`);

    expect(cardOf("Live Guy")).toHaveTextContent(
      `${liveSlot}Live Guyvs. MIZZ21.5 min12.502 TD31.5% own4.5val`,
    );
    expect(cardOf("Final Guy")).toHaveTextContent(
      `${finalSlot}Final Guyvs. MIZZ30.0055.0% own6.5val`,
    );
    expect(cardOf("Later Guy")).toHaveTextContent(
      `${preSlot}Later Guyvs. MIZZ0.0012.0% own`,
    );
  });

  it("shows the status dot and clock only for a live player, and the pill only once the game has started", async () => {
    const snapshot = makeSnapshot();
    build(snapshot, sport, slots);
    await renderLive(snapshot, `/live/${sport}?view=vips`);

    const live = within(cardOf("Live Guy"));
    expect(live.getByText("21.5 min")).toBeInTheDocument();
    expect(cardOf("Live Guy").querySelector("[data-pill]")).not.toBeNull();
    const final = cardOf("Final Guy");
    expect(final.textContent?.replace("Final Guy", "")).not.toMatch(/final/i);
    expect(final.querySelector("[data-pill]")).not.toBeNull();
    const pre = cardOf("Later Guy");
    expect(pre.querySelector("[data-pill]")).toBeNull();
    expect(pre).not.toHaveTextContent("FSU@MIZZ");
  });

  it("gives every card the same fixed height with and without stats", async () => {
    const snapshot = makeSnapshot();
    build(snapshot, sport, slots);
    await renderLive(snapshot, `/live/${sport}?view=vips`);

    const withStats = cardOf("Live Guy");
    const withoutStats = cardOf("Final Guy");
    expect(withStats).toHaveClass("h-[68px]");
    expect(withoutStats).toHaveClass("h-[68px]");
    expect(cardOf("Later Guy")).toHaveClass("h-[68px]");
  });
});
