import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import nflGolden from "../../contract/goldens/nfl_mid_slate.json";
import { cell, columns, golf, golfWithCut, PATH } from "./liveGolfTestKit";
import { renderLive, stubPhone, type Json } from "./liveHarness";

// The Players view's layout per sport: the desktop columns, and the phone's line and opened row.

const TAIL = ["Game", "Salary", "Own ↓", "Pts", "Value", "VIPs"];

/** Opens a player's phone row; returns the line under the name and the opened row's items in order. */
function openRow(player: string) {
  const button = screen.getByRole("button", { name: new RegExp(player) });
  fireEvent.click(button);
  const item = button.closest("li")!;
  const lineText = button.querySelector(
    ":scope > span:first-child > span:last-child",
  )!.textContent;
  const opened = item.querySelector("button + div")!;
  return {
    line: lineText,
    items: Array.from(opened.children).map((child) => child.textContent),
  };
}

describe("Players layout, NFL", () => {
  const nfl = () => structuredClone(nflGolden);

  it("lists the table's columns", async () => {
    await renderLive(nfl(), "/live/nfl");

    expect(columns()).toEqual(["Pos", "Player", ...TAIL]);
  });

  it("shows position and team under the name on a phone, and salary, matchup and status when opened", async () => {
    stubPhone();
    await renderLive(nfl(), "/live/nfl");

    const { line, items } = openRow("Jets");

    expect(line).toBe("DST · NYJ");
    expect(items).toEqual(["$2,800", "—", "Final", "On:vip_at_line"]);
  });
});

describe("Players layout, golf", () => {
  it("lists the Cut chance while a cut is in play", async () => {
    await renderLive(golfWithCut(), PATH);

    expect(columns()).toEqual([
      "Pos",
      "Player",
      "To Par",
      "Thru",
      "Cut %",
      "Win %",
      "Top-10 %",
      ...TAIL,
    ]);
  });

  it("lists no Cut chance when no cut is in play", async () => {
    await renderLive(golf(), PATH);

    expect(columns()).toEqual([
      "Pos",
      "Player",
      "To Par",
      "Thru",
      "Win %",
      "Top-10 %",
      ...TAIL,
    ]);
  });

  it("shows Live golf under the name on a phone, and the chances when opened", async () => {
    stubPhone();
    await renderLive(golfWithCut(), PATH);

    const { line, items } = openRow("Rory McIlroy");

    expect(line).toBe("3 · −8 · 14");
    expect(items).toEqual([
      "$11,000",
      "—",
      "Cut 99.88% · Win 15.25% · Top-10 82%",
      "On:vipgolfer",
    ]);
  });

  it("keeps the golf columns, blank, when no row carries Live golf", async () => {
    const snapshot = golf();
    for (const player of snapshot.sports.golf.players) delete player.live_golf;

    await renderLive(snapshot, PATH);

    expect(columns().slice(0, 6)).toEqual([
      "Pos",
      "Player",
      "To Par",
      "Thru",
      "Win %",
      "Top-10 %",
    ]);
    for (const column of ["Pos", "To Par", "Thru", "Win %", "Top-10 %"])
      expect(cell("Scottie Scheffler", column)).toHaveTextContent(/^—$/);
  });

  it("opens a final golfer's status after the chances and DataGolf's name", async () => {
    stubPhone();
    const snapshot: Json = golf();
    const fitzpatrick = snapshot.sports.golf.players.find(
      (player: Json) => player.name === "Matthew Fitzpatrick",
    );
    fitzpatrick.game_status = "Final";

    await renderLive(snapshot, PATH);

    const { items } = openRow("Matthew Fitzpatrick");

    expect(items).toEqual([
      "$7,000",
      "—",
      "Win 10% · Top-10 50%",
      "DataGolf: Fitzpatrick, Matt",
      "Final",
      "No VIPs",
    ]);
  });
});
