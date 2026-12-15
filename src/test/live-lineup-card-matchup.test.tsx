import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { load, renderLive, setPlayers, setVips } from "./liveHarness";

// A lineup card shows a long matchup ("vs. MIZZ") in full from 380px up and shortened ("vs MIZZ")
// below it. jsdom evaluates no breakpoints, so the test asserts both spans and their classes.

const PLAYERS = [
  { name: "Home Guy", matchup: "vs. MIZZ" },
  { name: "Away Guy", matchup: "at FSU" },
  { name: "Game Guy", matchup: "MIL@OKC" },
];
const SLOTS = ["QB", "RB", "WR"];

function cardOf(name: string) {
  const found = screen
    .getAllByRole("listitem")
    .find((item) => within(item).queryByText(name));
  if (!found) throw new Error(`No lineup card for ${name}`);
  return found;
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

describe("lineup card matchup at 360px", () => {
  it("renders a home matchup in both forms, each on its own breakpoint", async () => {
    await open();
    const card = within(cardOf("Home Guy"));
    expect(card.getByText("vs. MIZZ")).toHaveClass("max-[379px]:hidden");
    expect(card.getByText("vs MIZZ")).toHaveClass("min-[380px]:hidden");
  });

  it("renders an away matchup in both forms", async () => {
    await open();
    const card = within(cardOf("Away Guy"));
    expect(card.getByText("at FSU")).toHaveClass("max-[379px]:hidden");
    expect(card.getByText("@FSU")).toHaveClass("min-[380px]:hidden");
  });

  it("renders a matchup that does not shorten once, with no breakpoint class", async () => {
    await open();
    const matches = within(cardOf("Game Guy")).getAllByText("MIL@OKC");
    expect(matches).toHaveLength(1);
    expect(matches[0]).not.toHaveClass("max-[379px]:hidden");
    expect(matches[0]).not.toHaveClass("min-[380px]:hidden");
  });
});
