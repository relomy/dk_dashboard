import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  load,
  renderLive,
  setPlayers,
  setVips,
  type Json,
} from "./liveHarness";
import { CARD_HEIGHT } from "../components/live/cardLayout";
import nbaGolden from "../../contract/goldens/completed_nba.json";
import golfGolden from "../../contract/goldens/golf.json";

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

  it("renders each element of a live, a final and a pre-game card on the VIPs view", async () => {
    const snapshot = makeSnapshot();
    build(snapshot, sport, slots);
    await renderLive(snapshot, `/live/${sport}?view=vips`);

    const live = within(cardOf("Live Guy"));
    expect(live.getByText(liveSlot)).toHaveTextContent(liveSlot);
    expect(live.getByText("Live Guy")).toHaveTextContent("Live Guy");
    expect(live.getByText("vs. MIZZ")).toHaveTextContent("vs. MIZZ");
    expect(live.getByText("21.5 min")).toHaveTextContent("21.5 min");
    expect(live.getByText("12.50")).toHaveTextContent("12.50");
    expect(live.getByText("2 TD")).toHaveTextContent("2 TD");
    expect(live.getByText("31.5")).toHaveTextContent("31.5");
    expect(live.getByText("% own")).toHaveTextContent("% own");
    expect(live.getByText("4.5")).toHaveTextContent("4.5");
    expect(live.getByText("val")).toHaveTextContent("val");

    const final = within(cardOf("Final Guy"));
    expect(final.getByText(finalSlot)).toHaveTextContent(finalSlot);
    expect(final.getByText("30.00")).toHaveTextContent("30.00");
    expect(final.getByText("55.0")).toHaveTextContent("55.0");
    expect(final.getByText("6.5")).toHaveTextContent("6.5");
    expect(final.getByText("val")).toHaveTextContent("val");
    // A final player with no stats has no line 2 text beyond ownership and value.
    expect(final.queryByText("No stats yet")).toBeNull();

    const pre = within(cardOf("Later Guy"));
    expect(pre.getByText(preSlot)).toHaveTextContent(preSlot);
    expect(pre.getByText("0.00")).toHaveTextContent("0.00");
    expect(pre.getByText("12.0")).toHaveTextContent("12.0");
    expect(pre.getByText("No stats yet")).toHaveTextContent("No stats yet");
    expect(pre.queryByText("val")).toBeNull();
  });

  it("shows 'No stats yet' on a live player with no stat line, and a dot with no clock text", async () => {
    const snapshot = makeSnapshot();
    build(snapshot, sport, slots);
    const players = snapshot.sports[sport].players as Json[];
    for (const player of players) {
      if (player.name === "Live Guy") {
        delete player.stats_text;
        delete player.time_remaining_minutes;
      }
    }
    await renderLive(snapshot, `/live/${sport}?view=vips`);

    const live = within(cardOf("Live Guy"));
    expect(live.getByText("No stats yet")).toHaveTextContent("No stats yet");
    expect(live.queryByText(/min$/)).toBeNull();
    expect(live.queryByText(/in.progress/i)).toBeNull();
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
    expect(withStats).toHaveClass(CARD_HEIGHT);
    expect(withoutStats).toHaveClass(CARD_HEIGHT);
    expect(cardOf("Later Guy")).toHaveClass(CARD_HEIGHT);
  });
});

describe("golf keeps its own lineup card until #239", () => {
  it("shows the leaderboard position, Thru or tee time and the old card's layout on a golf VIP", async () => {
    const snapshot = structuredClone(golfGolden) as Json;
    const golfers = snapshot.sports.golf.players as Json[];
    golfers.find((player) => player.name === "Jon Rahm").game_status =
      "In Progress";
    await renderLive(snapshot, "/live/golf?view=vips");

    const rory = within(cardOf("Rory McIlroy"));
    expect(rory.getByText("3 · 14")).toHaveTextContent("3 · 14");
    const rahm = within(cardOf("Jon Rahm"));
    expect(rahm.getByText("T5 · 1:45")).toHaveTextContent("T5 · 1:45");
    // The old card shows the raw status as its clock, even a plain "In Progress".
    expect(rahm.getByText("In Progress")).toBeInTheDocument();
    expect(
      within(cardOf("Viktor Hovland")).getByText("WD"),
    ).toBeInTheDocument();
    // The old card: not the two-line card, so no fixed height, no "No stats yet", no "% own" label column.
    expect(cardOf("Rory McIlroy")).not.toHaveClass(CARD_HEIGHT);
    expect(cardOf("Rory McIlroy")).not.toHaveTextContent("No stats yet");
    expect(rory.getByText("Masters Tournament")).toBeInTheDocument();
    expect(rory.getByText("22% own")).toBeInTheDocument();
    expect(rory.getByText("0.00")).toBeInTheDocument();
  });

  it.each(["golf", "pgashowdown"])(
    "keeps the event line on a %s Train card",
    async (sport) => {
      const snapshot = structuredClone(golfGolden) as Json;
      snapshot.sports[sport] = snapshot.sports.golf;
      if (sport !== "golf") delete snapshot.sports.golf;
      snapshot.sports[sport].contests[0].train_clusters = [
        {
          cluster_id: "g1",
          user_count: 4,
          rank: 1,
          lineup_signature: "Rory McIlroy|Jon Rahm",
        },
      ];
      await renderLive(snapshot, `/live/${sport}?view=trains`);

      const rory = within(cardOf("Rory McIlroy"));
      expect(rory.getByText("Masters Tournament")).toBeInTheDocument();
      expect(rory.getByText("22% own")).toBeInTheDocument();
      expect(cardOf("Rory McIlroy")).not.toHaveClass(CARD_HEIGHT);
    },
  );

  it("keeps golf Train data as main had it: no stat line or proj, the raw status as the clock", async () => {
    const snapshot = structuredClone(golfGolden) as Json;
    const golfers = snapshot.sports.golf.players as Json[];
    const rory = golfers.find((player) => player.name === "Rory McIlroy");
    rory.game_status = "In-Progress";
    rory.stats_text = "3 BIRDIES";
    rory.rt_projection = 90;
    snapshot.sports.golf.contests[0].train_clusters = [
      {
        cluster_id: "g1",
        user_count: 4,
        rank: 1,
        lineup_signature: "Rory McIlroy|Jon Rahm",
      },
    ];
    await renderLive(snapshot, "/live/golf?view=trains");

    const card = cardOf("Rory McIlroy");
    expect(within(card).getByText("In-Progress")).toBeInTheDocument();
    expect(card).not.toHaveTextContent("3 BIRDIES");
    expect(card).not.toHaveTextContent(/proj/i);
    expect(card).not.toHaveTextContent("No stats yet");
  });
});

describe("a Train player the pool lacks", () => {
  it("shows a dash chip and no stat line", async () => {
    const snapshot = load();
    setPlayers(snapshot, [LIVE], "nfl");
    snapshot.sports.nfl.contests[0].train_clusters = [
      {
        cluster_id: "t1",
        user_count: 3,
        rank: 1,
        lineup_signature: "Live Guy|Ghost Guy",
      },
    ];
    await renderLive(snapshot, "/live/nfl?view=trains");

    const ghost = within(cardOf("Ghost Guy"));
    expect(cardOf("Ghost Guy").querySelector("[data-hue]")).toHaveTextContent(
      "—",
    );
    expect(ghost.queryByText("No stats yet")).toBeNull();
    expect(within(cardOf("Live Guy")).getByText("2 TD")).toBeInTheDocument();
  });
});
