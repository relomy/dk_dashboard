import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  CardOwnCell,
  CardValuePill,
  PositionChip,
} from "../components/live/cardAtoms";

afterEach(cleanup);

describe("card atoms", () => {
  it.each([
    [0, "0.0"],
    [20, "20.0"],
    [60, "60.0"],
  ])("own cell at %s renders %s", (own, text) => {
    render(<CardOwnCell own={own} />);
    expect(screen.getByText(text)).toHaveTextContent(text);
  });

  it.each([
    [99.94, "99.9"],
    [99.95, "100"],
    [100, "100"],
  ])("own cell at %s renders %s and keeps the top tint", (own, text) => {
    render(<CardOwnCell own={own} />);
    const cell = screen.getByText(text);
    expect(cell).toHaveTextContent(text);
    expect(cell).toHaveClass("bg-own-3", "w-10");
    expect(cell).not.toHaveAttribute("data-own");
  });

  it("own cell at 0% keeps the own-1 tint and is not the missing box", () => {
    render(<CardOwnCell own={0} />);
    const cell = screen.getByText("0.0");
    expect(cell).toHaveClass("bg-own-1");
    expect(cell).not.toHaveAttribute("data-own");
  });

  it("own cell renders a neutral dash, not own-1, when ownership is missing", () => {
    render(<CardOwnCell own={null} />);
    const cell = screen.getByText("—");
    expect(cell).toHaveAttribute("data-own", "missing");
    expect(cell).not.toHaveClass("bg-own-1");
    expect(cell).toHaveClass("bg-muted", "w-10");
  });

  it("the own cell and every value pill state share one height", () => {
    const base = { sport: "nba", slot: "PG", salary: 10000, projection: 50 };
    const { container } = render(
      <>
        <CardOwnCell own={5} />
        <CardValuePill {...base} gameStatus="final" value={5} />
        <CardValuePill {...base} gameStatus="in-progress" value={5} />
        <CardValuePill
          {...base}
          gameStatus="in-progress"
          projection={null}
          value={5}
        />
        <CardValuePill {...base} gameStatus="in-progress" value={null} />
        <CardValuePill {...base} gameStatus="final" value={null} />
      </>,
    );
    const cells = Array.from(container.children);
    expect(cells).toHaveLength(6);
    for (const cell of cells) expect(cell).toHaveClass("h-[21px]");
  });

  it("a live pill with no value is outlined, with a dash", () => {
    render(
      <CardValuePill
        sport="nba"
        slot="PG"
        salary={10000}
        projection={50}
        gameStatus="in-progress"
        value={null}
      />,
    );
    expect(screen.getByText("—")).toHaveAttribute("data-pill", "live-outlined");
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
