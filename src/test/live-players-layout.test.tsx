import { describe, expect, it } from "vitest";
import completedNbaGolden from "../../contract/goldens/completed_nba.json";
import mlbGolden from "../../contract/goldens/mlb.json";
import nflLiveSelectionGolden from "../../contract/goldens/nfl_live_selection.json";
import nflGolden from "../../contract/goldens/nfl_mid_slate.json";
import zeroVipGolden from "../../contract/goldens/zero_vip.json";
import { cell, columns, golf, golfWithCut, PATH } from "./liveGolfTestKit";
import { openPhoneRow, renderLive, stubPhone } from "./liveHarness";

// The Players view's layout per sport: the desktop columns, and the phone's line and opened row.

const TAIL = ["Salary", "Own ↓", "Points", "Value", "VIPs"];
const NON_GOLF_TAIL = ["Game", ...TAIL];

describe("Players layout, NFL", () => {
  const nfl = () => structuredClone(nflGolden);

  it("lists the table's columns", async () => {
    await renderLive(nfl(), "/live/nfl");

    expect(columns()).toEqual(["Pos", "Player", ...NON_GOLF_TAIL]);
  });

  it("shows the matchup under the name on a phone, and salary, projection and pace when opened", async () => {
    stubPhone();
    await renderLive(nfl(), "/live/nfl");

    const { line, facts, vips } = openPhoneRow("Jets");

    expect(line).toBe("NYJ, final");
    expect(facts).toEqual(["Salary $2,800"]);
    expect(vips).toHaveLength(1);
  });

  it("carries the matchup under the name for when the Game column has no room", async () => {
    await renderLive(nfl(), "/live/nfl");

    expect(
      cell("Jets", "Player").querySelector("[data-row-line]"),
    ).toHaveTextContent("NYJ, final");
    expect(cell("Jets", "Game")).toHaveTextContent("NYJ, final");
  });
});

describe("Players layout, golf", () => {
  it("lists the Cut chance while a cut is in play", async () => {
    await renderLive(golfWithCut(), PATH);

    // jsdom ignores Tailwind's `hidden`, so the wide-only Top 5 and Top 20 headers are still in the DOM.
    expect(columns()).toEqual([
      "Pos",
      "Player",
      "To par",
      "Today",
      "Thru",
      "Cut",
      "Win",
      "Top 5",
      "Top 10",
      "Top 20",
      ...TAIL,
    ]);
  });

  it("lists no Cut chance when no cut is in play", async () => {
    await renderLive(golf(), PATH);

    expect(columns()).toEqual([
      "Pos",
      "Player",
      "To par",
      "Today",
      "Thru",
      "Win",
      "Top 5",
      "Top 10",
      "Top 20",
      ...TAIL,
    ]);
  });

  it("shows Live golf under the name on a phone, and salary, today and the chances when opened", async () => {
    stubPhone();
    await renderLive(golfWithCut(), PATH);

    const { line, facts, vips } = openPhoneRow("Rory McIlroy");

    expect(line).toBe("−8, thru 14");
    expect(facts).toEqual([
      "Salary $11,000",
      "Today −2",
      "Make cut 99.88%",
      "Win 15.25%",
      "Top 5 61%",
      "Top 10 82%",
      "Top 20 95.5%",
    ]);
    expect(vips).toHaveLength(1);
  });

  it("keeps the golf columns, blank, when no row carries Live golf", async () => {
    const snapshot = golf();
    for (const player of snapshot.sports.golf.players) delete player.live_golf;

    await renderLive(snapshot, PATH);

    const golfColumns = [
      "Pos",
      "Player",
      "To par",
      "Today",
      "Thru",
      "Win",
      "Top 5",
      "Top 10",
      "Top 20",
    ];
    expect(columns().slice(0, 9)).toEqual(golfColumns);
    for (const column of golfColumns.filter((name) => name !== "Player"))
      expect(cell("Scottie Scheffler", column)).toHaveTextContent(
        /^–unavailable$/,
      );
  });

  it("renders a golfer's Today and Top 5 and Top 20, and a dash for Today on the withdrawn golfer", async () => {
    await renderLive(golfWithCut(), PATH);

    expect(cell("Rory McIlroy", "Today")).toHaveTextContent(/^−2$/);
    expect(cell("Rory McIlroy", "Top 5")).toHaveTextContent(/^61%$/);
    expect(cell("Rory McIlroy", "Top 20")).toHaveTextContent(/^95\.5%$/);
    expect(cell("Viktor Hovland", "Today")).toHaveTextContent(/^–unavailable$/);
  });

  it("carries today and holes under the name for when their columns have no room", async () => {
    await renderLive(golfWithCut(), PATH);

    expect(
      cell("Rory McIlroy", "Player").querySelector("[data-row-line]"),
    ).toHaveTextContent("today −2, thru 14");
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
