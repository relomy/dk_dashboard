import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  CardOwnCell,
  CardValuePill,
  PositionChip,
} from "../components/live/cardAtoms";

describe("card atoms", () => {
  it.each([
    [0, "0.0"],
    [20, "20.0"],
    [60, "60.0"],
  ])("own cell at %s renders %s", (own, text) => {
    render(<CardOwnCell own={own} />);
    expect(screen.getByText(text)).toHaveTextContent(text);
  });

  it("own cell renders a dash when ownership is missing", () => {
    render(<CardOwnCell own={null} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it.each([
    ["nba", "C", "C", "lime"],
    ["nba", "PG", "PG", "blue"],
    ["nfl", "DST", "DST", "purple"],
    ["cfb", "S-FLEX", "SFLX", "slate"],
    ["golf", "G", "G", "none"],
  ])("%s chip %s renders %s with hue %s", (sport, slot, text, hue) => {
    render(<PositionChip sport={sport} slot={slot} />);
    const chip = screen.getByText(text);
    expect(chip).toHaveAttribute("data-hue", hue);
    expect(chip).not.toHaveAttribute("data-variant");
  });

  it("captain chip is the rainbow variant with no star", () => {
    const { container } = render(<PositionChip sport="nba" slot="CPT" />);
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveAttribute("data-variant", "rainbow");
    expect(root).not.toHaveAttribute("data-hue");
    expect(root).toHaveTextContent("CPT");
    expect(root.children).toHaveLength(0);
    expect(container.querySelector("svg")).toBeNull();
    expect(container).not.toHaveTextContent("★");
  });

  it("value pill states", () => {
    const base = { sport: "nba", slot: "PG", salary: 10000, projection: 50 };
    const { rerender, container } = render(
      <CardValuePill {...base} gameStatus="final" value={5.04} />,
    );
    expect(screen.getByText("5.0")).toHaveAttribute("data-pill", "final");
    rerender(<CardValuePill {...base} gameStatus="in-progress" value={2.1} />);
    expect(screen.getByText("2.1")).toHaveAttribute(
      "data-pill",
      "live-projected",
    );
    rerender(
      <CardValuePill
        {...base}
        projection={null}
        gameStatus="in-progress"
        value={2.1}
      />,
    );
    expect(screen.getByText("2.1")).toHaveAttribute(
      "data-pill",
      "live-outlined",
    );
    rerender(<CardValuePill {...base} gameStatus="pre-game" value={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
