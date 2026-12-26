import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import nbaShowdownGolden from "../../contract/goldens/nba_showdown.json";
import {
  load,
  renderLive,
  type Json,
  setPlayers,
  setVips,
} from "./liveHarness";

// Tapping a lineup card opens a third line with salary and pace; each card opens on its own.

const PLAYERS = [
  {
    name: "Live Guy",
    game_status: "In Progress",
    fantasy_points: 12.5,
    rt_projection: 20,
    ownership_pct: 31.5,
    value: 4.5,
  },
  {
    name: "Unprojected Guy",
    game_status: "In Progress",
    fantasy_points: 5,
    ownership_pct: 10,
    value: 1,
  },
  {
    name: "Final Guy",
    game_status: "Final",
    fantasy_points: 30,
    rt_projection: 28,
    ownership_pct: 55,
    value: 6.5,
  },
  {
    name: "Later Guy",
    game_status: "FSU@MIZZ 07:30PM ET",
    fantasy_points: 0,
    rt_projection: 18,
    ownership_pct: 12,
    value: 0,
  },
  {
    name: "Captain Guy",
    game_status: "In Progress",
    fantasy_points: 9,
    rt_projection: 15,
    ownership_pct: 20,
    value: 2,
  },
];
const SLOTS = ["QB", "RB", "WR", "TE", "CPT"];

function cardOf(name: string) {
  const found = screen
    .getAllByRole("listitem")
    .find((item) => within(item).queryByText(name));
  if (!found) throw new Error(`No lineup card for ${name}`);
  return found;
}

function toggleOf(name: string) {
  return within(cardOf(name)).getByRole("button");
}

async function open() {
  const snapshot = load();
  setPlayers(snapshot, PLAYERS, "nfl");
  setVips(
    snapshot,
    [
      {
        key: "vip-a",
        name: "First VIP",
        liveRows: PLAYERS.map((player, index) => ({
          slot: SLOTS[index],
          player_name: player.name,
          salary: 5000,
          player_key: `test:${index}`,
        })),
      },
    ],
    "nfl",
  );
  await renderLive(snapshot, "/live/nfl?view=vips");
}

describe("lineup card expansion", () => {
  it("opens the third line on tap and closes it on a second tap", async () => {
    await open();
    const toggle = toggleOf("Live Guy");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(cardOf("Live Guy")).not.toHaveTextContent("on pace");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const controlled = document.getElementById(
      toggle.getAttribute("aria-controls") ?? "",
    );
    expect(controlled).toHaveTextContent("$5,000 · 4.5 now · on pace 4.0");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(cardOf("Live Guy")).not.toHaveTextContent("on pace");
  });

  it("keeps the first card open when another opens", async () => {
    await open();
    fireEvent.click(toggleOf("Live Guy"));
    fireEvent.click(toggleOf("Final Guy"));
    expect(toggleOf("Live Guy")).toHaveAttribute("aria-expanded", "true");
    expect(toggleOf("Final Guy")).toHaveAttribute("aria-expanded", "true");
    expect(toggleOf("Later Guy")).toHaveAttribute("aria-expanded", "false");
  });

  it("shows the live line with pace and the dotted legend", async () => {
    await open();
    fireEvent.click(toggleOf("Live Guy"));
    const card = within(cardOf("Live Guy"));
    expect(
      card.getByText("$5,000 · 4.5 now · on pace 4.0"),
    ).toBeInTheDocument();
    expect(
      card.getByText("dotted = value so far, coloured by projected value"),
    ).toBeInTheDocument();
  });

  it("shows no pace and the outlined legend for a live player without a projection", async () => {
    await open();
    fireEvent.click(toggleOf("Unprojected Guy"));
    const card = within(cardOf("Unprojected Guy"));
    expect(card.getByText("$5,000 · 1.0 now")).toBeInTheDocument();
    expect(card.getByText("outlined = no projection")).toBeInTheDocument();
  });

  it("shows the final and pre-game lines with no legend", async () => {
    await open();
    fireEvent.click(toggleOf("Final Guy"));
    fireEvent.click(toggleOf("Later Guy"));
    const final = within(cardOf("Final Guy"));
    expect(
      final.getByText("$5,000 · proj 28.0 · 5.6 pts/$1k"),
    ).toBeInTheDocument();
    expect(cardOf("Final Guy")).not.toHaveTextContent("=");
    const pre = within(cardOf("Later Guy"));
    expect(
      pre.getByText("$5,000 · proj 18.0 · 3.6 pts/$1k"),
    ).toBeInTheDocument();
    expect(cardOf("Later Guy")).not.toHaveTextContent("=");
  });

  it("notes the x1.5 captain multiplier and shows no pace figure for a Captain", async () => {
    await open();
    fireEvent.click(toggleOf("Captain Guy"));
    const card = within(cardOf("Captain Guy"));
    expect(card.getByText("$5,000 · 2.0 now")).toBeInTheDocument();
    expect(card.getByText("CPT · points ×1.5")).toBeInTheDocument();
    expect(cardOf("Captain Guy")).not.toHaveTextContent("on pace");
  });

  it("shows proj but no pts/$1k on a pre-game Captain", async () => {
    const snapshot = load();
    setPlayers(snapshot, [PLAYERS[3]], "nfl");
    setVips(
      snapshot,
      [
        {
          key: "vip-a",
          name: "First VIP",
          liveRows: [
            {
              slot: "CPT",
              player_name: "Later Guy",
              salary: 5000,
              player_key: "test:0",
            },
          ],
        },
      ],
      "nfl",
    );
    await renderLive(snapshot, "/live/nfl?view=vips");
    fireEvent.click(toggleOf("Later Guy"));
    const card = within(cardOf("Later Guy"));
    expect(card.getByText("$5,000 · proj 18.0")).toBeInTheDocument();
    expect(card.getByText("CPT · points ×1.5")).toBeInTheDocument();
  });

  it("shows proj but no pts/$1k on a final Captain in the Showdown golden", async () => {
    const snapshot = structuredClone(nbaShowdownGolden) as Json;
    const showdown = (
      snapshot as {
        sports: { nbashowdown: { players: { game_status: string }[] } };
      }
    ).sports.nbashowdown;
    for (const player of showdown.players) player.game_status = "Final";
    await renderLive(snapshot, "/live/nbashowdown?view=vips");
    const wemby = cardOf("Victor Wembanyama");
    fireEvent.click(within(wemby).getByRole("button"));
    expect(wemby).toHaveTextContent("CPT · points ×1.5");
    expect(wemby).toHaveTextContent(/\$[\d,]+ · proj 54\.5(?! ·)/);
    expect(wemby).not.toHaveTextContent("pts/$1k");
    expect(wemby).not.toHaveTextContent("on pace");
  });

  it("shows the Captain's own price, not the Flex price, in the Showdown golden", async () => {
    await renderLive(
      structuredClone(nbaShowdownGolden) as Json,
      "/live/nbashowdown?view=vips",
    );
    const wemby = cardOf("Victor Wembanyama");
    fireEvent.click(within(wemby).getByRole("button"));
    expect(wemby).toHaveTextContent("$16,500");
    expect(wemby).not.toHaveTextContent("$11,000");
  });
});
