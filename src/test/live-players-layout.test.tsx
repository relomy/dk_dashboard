import { within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import completedNbaGolden from "../../contract/goldens/completed_nba.json";
import mlbGolden from "../../contract/goldens/mlb.json";
import nflLiveSelectionGolden from "../../contract/goldens/nfl_live_selection.json";
import nflGolden from "../../contract/goldens/nfl_mid_slate.json";
import zeroVipGolden from "../../contract/goldens/zero_vip.json";
import { cell, columns, golf, golfWithCut, PATH } from "./liveGolfTestKit";
import { openPhoneRow, renderLive, stubPhone, type Json } from "./liveHarness";

// The Players view's layout per sport: the desktop columns, and the phone's line and opened row.

const TAIL = ["Salary", "Own ↓", "Pts", "Value", "VIPs"];
const NON_GOLF_TAIL = ["Game", ...TAIL];

describe("Players layout, NFL", () => {
  const nfl = () => structuredClone(nflGolden);

  it("lists the table's columns", async () => {
    await renderLive(nfl(), "/live/nfl");

    expect(columns()).toEqual(["Pos", "Player", ...NON_GOLF_TAIL]);
  });

  it("shows position and team under the name on a phone, and salary, matchup and status when opened", async () => {
    stubPhone();
    await renderLive(nfl(), "/live/nfl");

    const { line, items } = openPhoneRow("Jets");

    expect(line).toBe("DST · NYJ");
    expect(items).toEqual([
      "$2,800",
      "9.00 pts · 8% own",
      "—",
      "Final",
      "On:vip_at_line",
    ]);
  });

  it("keeps a player's name on one line", async () => {
    await renderLive(nfl(), "/live/nfl");

    expect(within(cell("Jets", "Player")).getByText("Jets")).toHaveClass(
      "whitespace-nowrap",
    );
  });
});

describe("Players layout, golf", () => {
  it("lists the Cut chance while a cut is in play", async () => {
    await renderLive(golfWithCut(), PATH);

    // jsdom ignores Tailwind's `hidden`, so the wide-only Top-5 and Top-20 headers are still in the DOM.
    expect(columns()).toEqual([
      "Pos",
      "Player",
      "To Par",
      "Today",
      "Thru",
      "Cut",
      "Win",
      "Top-5",
      "Top-10",
      "Top-20",
      ...TAIL,
    ]);
  });

  it("lists no Cut chance when no cut is in play", async () => {
    await renderLive(golf(), PATH);

    expect(columns()).toEqual([
      "Pos",
      "Player",
      "To Par",
      "Today",
      "Thru",
      "Win",
      "Top-5",
      "Top-10",
      "Top-20",
      ...TAIL,
    ]);
  });

  it("shows Live golf under the name on a phone, and the chances when opened", async () => {
    stubPhone();
    await renderLive(golfWithCut(), PATH);

    const { line, items } = openPhoneRow("Rory McIlroy");

    expect(line).toBe("3 · −8 · 14");
    expect(items).toEqual([
      "$11,000",
      "0.00 pts · 22% own",
      "—",
      "Today −2",
      "Cut 99.88% · Win 15.25% · Top-5 61% · Top-10 82% · Top-20 95.5%",
      "On:vipgolfer",
    ]);
  });

  it("keeps the golf columns, blank, when no row carries Live golf", async () => {
    const snapshot = golf();
    for (const player of snapshot.sports.golf.players) delete player.live_golf;

    await renderLive(snapshot, PATH);

    const golfColumns = [
      "Pos",
      "Player",
      "To Par",
      "Today",
      "Thru",
      "Win",
      "Top-5",
      "Top-10",
      "Top-20",
    ];
    expect(columns().slice(0, 9)).toEqual(golfColumns);
    for (const column of golfColumns.filter((name) => name !== "Player"))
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

    const { items } = openPhoneRow("Matthew Fitzpatrick");

    expect(items).toEqual([
      "$7,000",
      "0.00 pts · 3.5% own",
      "—",
      "Today E",
      "Win 10% · Top-5 30% · Top-10 50% · Top-20 70%",
      "DataGolf: Fitzpatrick, Matt",
      "Final",
      "No VIPs",
    ]);
  });

  it("renders a golfer's Today and Top-5 and Top-20, and a dash for Today on the withdrawn golfer", async () => {
    await renderLive(golfWithCut(), PATH);

    expect(cell("Rory McIlroy", "Today")).toHaveTextContent(/^−2$/);
    expect(cell("Rory McIlroy", "Top-5")).toHaveTextContent(/^61%$/);
    expect(cell("Rory McIlroy", "Top-20")).toHaveTextContent(/^95\.5%$/);
    expect(cell("Viktor Hovland", "Today")).toHaveTextContent(/^—$/);
  });

  // jsdom has no layout, so this checks the class; the 1440 px fit is checked in a browser.
  it("lets a long golfer name wrap", async () => {
    await renderLive(golf(), PATH);

    const name = within(cell("Rory McIlroy", "Player")).getByText(
      "Rory McIlroy",
    );
    expect(name).not.toHaveClass("whitespace-nowrap");
  });

  it("renders a positive Today with its plus sign", async () => {
    await renderLive(golfWithCut(), PATH);

    expect(cell("Tommy Fleetwood", "Today")).toHaveTextContent(/^\+2$/);
  });
});

describe("Players layout, other sports keep Game", () => {
  it.each([
    ["mlb", "mlb", mlbGolden],
    ["completed_nba", "nba", completedNbaGolden],
    ["nfl_live_selection", "nfl", nflLiveSelectionGolden],
    ["zero_vip", "nba", zeroVipGolden],
  ])("lists Game in the %s golden's columns", async (_name, sport, golden) => {
    await renderLive(structuredClone(golden), `/live/${sport}`);

    expect(columns()).toEqual(["Pos", "Player", ...NON_GOLF_TAIL]);
  });
});
