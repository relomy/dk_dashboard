import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PositionChip } from "../components/live/cardAtoms";
import { slotChip } from "../lib/liveModel";
import { positionChip } from "../lib/playerList";

describe("PositionChip", () => {
  it.each([
    ["nba", "C", "C", "lime"],
    ["nba", "PG", "PG", "blue"],
    ["nfl", "DST", "DST", "purple"],
    ["cfb", "S-FLEX", "SFLX", "slate"],
    ["nfl", "K", "K", "teal"],
    ["golf", "G", "G", "none"],
  ])("%s chip %s renders %s with hue %s", (sport, slot, text, hue) => {
    render(<PositionChip chip={slotChip(sport, slot)} />);
    const chip = screen.getByText(text);
    expect(chip).toHaveAttribute("data-hue", hue);
    expect(chip).not.toHaveAttribute("data-variant");
  });

  it("a Showdown kicker is teal", () => {
    render(<PositionChip chip={positionChip("nflshowdown", "K")} />);
    expect(screen.getByText("K")).toHaveAttribute("data-hue", "teal");
  });

  it("captain chip is the rainbow variant with no star", () => {
    const { container } = render(
      <PositionChip chip={slotChip("nfl", "CPT")} />,
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveAttribute("data-variant", "rainbow");
    expect(root).not.toHaveAttribute("data-hue");
    expect(root).toHaveTextContent("CPT");
    expect(root.children).toHaveLength(0);
    expect(container.querySelector("svg")).toBeNull();
    expect(container).not.toHaveTextContent("★");
  });
});
