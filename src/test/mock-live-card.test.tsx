import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderLive, type Json } from "./liveHarness";
import liveCardSnapshot from "../../public/mock/snapshots/live-mock-nfl-live-card.json";

// The README's mock section points a reviewer at this snapshot to check the player card at narrow
// widths: in-progress players with a game clock, points and a stat line, and a long name.

function cardOf(name: string) {
  const found = screen
    .getAllByRole("listitem")
    .find((item) => within(item).queryByText(name));
  if (!found) throw new Error(`No lineup card for ${name}`);
  return found;
}

describe("mock snapshot with a live card", () => {
  it("shows an in-progress card with a long name, a game clock, points and a stat line", async () => {
    await renderLive(
      structuredClone(liveCardSnapshot) as Json,
      "/live/nfl?view=vips&vip=e08",
    );

    const card = cardOf("Equanimeous St. Brown");
    expect(card).toHaveTextContent("Equanimeous St. Brown");
    expect(card).toHaveTextContent("4m");
    expect(card).toHaveTextContent("9.40");
    expect(card).toHaveTextContent("7 rec, 96 yds");
    expect(within(card).queryByText("No stats yet")).not.toBeInTheDocument();
  });
});
