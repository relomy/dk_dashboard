import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderLive, type Json } from "./liveHarness";
import showdownSnapshot from "../../public/mock/snapshots/live-mock-nba-showdown-captain.json";

// The README's mock section points a reviewer at this snapshot to check a Showdown Captain's price:
// the lineup row carries 1.5x the Flex price the pool holds.

function cardOf(name: string) {
  const found = screen
    .getAllByRole("listitem")
    .find((item) => within(item).queryByText(name));
  if (!found) throw new Error(`No lineup card for ${name}`);
  return found;
}

describe("mock snapshot with a Showdown Captain", () => {
  it("shows the Captain's own price on the card, not the Flex price", async () => {
    await renderLive(
      structuredClone(showdownSnapshot) as Json,
      "/live/nbashowdown?view=vips",
    );

    const card = cardOf("Victor Wembanyama");
    fireEvent.click(within(card).getByRole("button"));
    expect(card).toHaveTextContent("$16,500");
    expect(card).not.toHaveTextContent("$11,000");
  });

  it("shows a train's Captain in his slot at his price, and its hidden slot", async () => {
    await renderLive(
      structuredClone(showdownSnapshot) as Json,
      "/live/nbashowdown?view=trains&train=mocktrain001",
    );

    const card = screen
      .getAllByRole("listitem")
      .filter((item) => within(item).queryByText("Victor Wembanyama"))
      .find((item) => within(item).queryByRole("button"));
    if (!card) throw new Error("No lineup card for the Captain");
    fireEvent.click(within(card).getByRole("button"));
    expect(card).toHaveTextContent("CPT");
    expect(card).toHaveTextContent("$16,500");
    expect(screen.getByText("Locked")).toBeInTheDocument();
  });
});
