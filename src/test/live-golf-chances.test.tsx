import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { cell, columns, golf, golfWithCut, PATH } from "./liveGolfTestKit";
import { playerRow, renderLive, stubPhone, type Json } from "./liveHarness";

// Golfer chances and the Golfer match mark in the golf Players view.

describe("golf Players table chances", () => {
  it("shows each golfer's win and top-10 chances in percentage points", async () => {
    await renderLive(golf(), PATH);

    expect(cell("Scottie Scheffler", "Win %")).toHaveTextContent(/^61.23%$/);
    expect(cell("Scottie Scheffler", "Top-10 %")).toHaveTextContent(/^98.7%$/);
    expect(cell("Xander Schauffele", "Win %")).toHaveTextContent(/^0%$/);
    expect(cell("Xander Schauffele", "Top-10 %")).toHaveTextContent(/^0.31%$/);
    expect(cell("Viktor Hovland", "Win %")).toHaveTextContent(/^—$/);
    expect(cell("Sahith Theegala", "Top-10 %")).toHaveTextContent(/^—$/);
  });
});

describe("golf Players table Cut %", () => {
  it("shows each golfer's make-cut chance while a cut is in play", async () => {
    await renderLive(golfWithCut(), PATH);

    expect(columns().slice(2, 10)).toEqual([
      "To Par",
      "Today",
      "Thru",
      "Cut %",
      "Win %",
      "Top-5 %",
      "Top-10 %",
      "Top-20 %",
    ]);
    expect(cell("Scottie Scheffler", "Cut %")).toHaveTextContent(/^100%$/);
    expect(cell("Xander Schauffele", "Cut %")).toHaveTextContent(/^18.34%$/);
    expect(cell("Viktor Hovland", "Cut %")).toHaveTextContent(/^—$/);
    expect(cell("Sahith Theegala", "Cut %")).toHaveTextContent(/^—$/);
  });

  it("has no Cut % column when no cut is in play", async () => {
    await renderLive(golf(), PATH);

    expect(columns()).toContain("Win %");
    expect(columns()).not.toContain("Cut %");
  });

  it("keeps the column while the table is searched down to golfers without a chance", async () => {
    await renderLive(golfWithCut(), PATH);

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "Hovland" },
    });

    expect(cell("Viktor Hovland", "Cut %")).toHaveTextContent(/^—$/);
  });
});

describe("golf Players list on a phone", () => {
  /** Opens a golfer's row and returns the list item. */
  function expand(golfer: string) {
    const row = screen.getByRole("button", { name: new RegExp(golfer) });
    fireEvent.click(row);
    return within(row.closest("li")!);
  }

  it("shows a golfer's chances when their row is opened", async () => {
    stubPhone();
    await renderLive(golfWithCut(), PATH);

    expect(
      expand("Rory McIlroy").getByText(
        "Cut 99.88% · Win 15.25% · Top-5 61% · Top-10 82% · Top-20 95.5%",
      ),
    ).toBeInTheDocument();
  });

  it("leaves out Cut % when no cut is in play", async () => {
    stubPhone();
    await renderLive(golf(), PATH);

    expect(
      expand("Rory McIlroy").getByText(
        "Win 15.25% · Top-5 61% · Top-10 82% · Top-20 95.5%",
      ),
    ).toBeInTheDocument();
  });
});

describe("fuzzy Golfer match", () => {
  const mark = (within_: HTMLElement) =>
    within(within_).queryByRole("img", { name: /fuzzy match/i });

  it("marks a fuzzy match and names DataGolf's golfer in a tooltip", async () => {
    await renderLive(golf(), PATH);

    const fuzzy = mark(playerRow("Matthew Fitzpatrick"));
    expect(fuzzy).toHaveTextContent(/^≈$/);
    expect(fuzzy).toHaveAttribute(
      "title",
      "Fuzzy match with DataGolf's Fitzpatrick, Matt",
    );
  });

  it("marks neither an exact match nor a correction", async () => {
    await renderLive(golf(), PATH);

    expect(mark(playerRow("Scottie Scheffler"))).not.toBeInTheDocument();
    expect(mark(playerRow("Sam Stevens"))).not.toBeInTheDocument();
    expect(mark(playerRow("Sahith Theegala"))).not.toBeInTheDocument();
  });

  it("marks the golfer on a phone, with DataGolf's name in the opened row", async () => {
    stubPhone();
    await renderLive(golf(), PATH);

    const row = screen.getByRole("button", { name: /Matthew Fitzpatrick/ });
    expect(mark(row)).toHaveTextContent("≈");
    fireEvent.click(row);
    expect(
      within(row.closest("li")!).getByText("DataGolf: Fitzpatrick, Matt"),
    ).toBeInTheDocument();
  });

  it("marks a VIP's fuzzy-matched golfer, and no other, in their lineup", async () => {
    const snapshot = golf();
    const rory = snapshot.sports.golf.players.find(
      (player: Json) => player.name === "Rory McIlroy",
    );
    rory.live_golf.matched_by = "fuzzy";
    rory.live_golf.dg_name = "McIlroy, Rory D.";

    await renderLive(snapshot, `${PATH}?view=vips`);

    const marks = screen.getAllByRole("img", { name: /fuzzy match/i });
    expect(marks.map((node) => node.getAttribute("title"))).toEqual([
      "Fuzzy match with DataGolf's McIlroy, Rory D.",
    ]);
  });
});
