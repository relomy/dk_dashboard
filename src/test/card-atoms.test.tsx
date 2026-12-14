import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  CardOwnCell,
  CardValuePill,
  PositionChip,
} from "../components/live/cardAtoms";

describe("card atoms", () => {
  it.each([
    [0, "0.0", "bg-own-1"],
    [20, "20.0", "bg-own-2"],
    [60, "60.0", "bg-own-3"],
  ])("own cell at %s renders %s with a capped tint", (own, text, tint) => {
    render(<CardOwnCell own={own} />);
    const cell = screen.getByText(text);
    expect(cell).toHaveTextContent(text);
    expect(cell).toHaveClass("text-foreground");
    expect(cell).not.toHaveClass("bg-own-4", "bg-own-5");
    expect(cell).toHaveClass(tint, "justify-center", "items-center");
  });

  it("position chip uses theme tokens", () => {
    render(<PositionChip sport="nba" position="C" />);
    expect(screen.getByText("C")).toHaveClass(
      "border-pos-lime",
      "text-pos-lime",
    );
  });

  it("captain chip uses the rainbow variant with no star", () => {
    const { container } = render(<PositionChip sport="nba" position="CPT" />);
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveAttribute("data-variant", "rainbow");
    expect(root).toHaveClass("cpt-rainbow", "rounded-sm", "text-foreground");
    expect(root).not.toHaveClass("bg-card");
    expect(root).toHaveTextContent("CPT");
    expect(root.children).toHaveLength(0);
    expect(container.querySelector("svg")).toBeNull();
    expect(container).not.toHaveTextContent("★");
  });

  it.each(["C", "PG", "QB", "DST", "UTIL", "CPT"])(
    "chip %s shares the min width and height",
    (position) => {
      const { container } = render(
        <PositionChip sport="nba" position={position} />,
      );
      expect(container.firstElementChild).toHaveClass("min-w-8", "h-[17px]");
    },
  );

  it("value pill states", () => {
    const base = { sport: "nba", slot: "PG", salary: 10000, projection: 50 };
    const { rerender, container } = render(
      <CardValuePill {...base} gameStatus="Final" value={5.04} />,
    );
    expect(screen.getByText("5.0")).toHaveClass(
      "bg-value-good-bg",
      "border",
      "border-transparent",
    );
    rerender(<CardValuePill {...base} gameStatus="In Progress" value={2.1} />);
    expect(screen.getByText("2.1")).toHaveClass(
      "border-dotted",
      "text-value-good",
    );
    rerender(
      <CardValuePill
        {...base}
        projection={null}
        gameStatus="In Progress"
        value={2.1}
      />,
    );
    expect(screen.getByText("2.1")).toHaveClass(
      "border",
      "border-border",
      "text-foreground",
    );
    rerender(<CardValuePill {...base} gameStatus="LAL@BOS" value={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
