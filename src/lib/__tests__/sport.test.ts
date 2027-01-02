import { describe, expect, it } from "vitest";
import { asSupportedSnapshot } from "./supportedSnapshot";
import { replay, vip } from "./replayTestKit";
import liveCard from "../../../public/mock/snapshots/live-mock-nfl-live-card.json";
import { opensText } from "../leverageView";
import { buildLiveModel } from "../liveModel";
import { lineupView } from "../lineupRows";
import { firstStartKey, notStarted } from "../panel";
import { vipFacts } from "../panelFacts";
import { positionChip } from "../playerList";
import { replayLineup } from "../replayLineup";
import { baseSport, shownKey, sportName } from "../sport";

/** The Sunday slates beside the main one; every choice by sport must answer as it does for "nfl". */
const SLATES = ["nflearly", "nflafternoon"];

/* oxlint-disable typescript/no-explicit-any, typescript/no-unsafe-member-access, typescript/no-unsafe-assignment -- The fixture is renamed to another sport key. */
function modelOf(key: string) {
  const snapshot: any = structuredClone(liveCard);
  snapshot.sports = { [key]: snapshot.sports.nfl };
  const result = buildLiveModel(asSupportedSnapshot(snapshot), key);
  if (result.kind !== "ready") throw new Error("Not renderable");
  return result.model;
}
/* oxlint-enable typescript/no-explicit-any, typescript/no-unsafe-member-access, typescript/no-unsafe-assignment */

describe("sport keys", () => {
  it.each([
    ["nflearly", "nfl"],
    ["nflafternoon", "nfl"],
    ["NFLShowdown", "nfl"],
    ["pgaweekend", "pga"],
    ["nbashowdown", "nba"],
    ["nfl", "nfl"],
    ["cfb", "cfb"],
    ["golf", "golf"],
    ["soc", "soc"],
  ])("plays %s under %s", (key, base) => {
    expect(baseSport(key)).toBe(base);
  });

  it.each([
    ["nflearly", "NFL Early"],
    ["NFLEarly", "NFL Early"],
    ["nflafternoon", "NFL Afternoon"],
    ["NFLAfternoon", "NFL Afternoon"],
    ["nflshowdown", "NFL Showdown"],
    ["NFLSHOWDOWN", "NFL Showdown"],
    ["pgashowdown", "PGA Showdown"],
    ["PGAWeekend", "PGA Weekend"],
    ["golf", "Golf"],
    ["GOLF", "Golf"],
    ["nfl", "NFL"],
    ["nba", "NBA"],
  ])("reads %s as %s", (key, name) => {
    expect(sportName(key)).toBe(name);
  });
});

it.each([
  ["nflearly", "NFL Early"],
  ["NFLAFTERNOON", "NFL Afternoon"],
  ["nflshowdown", "nflshowdown"],
  ["NFLSHOWDOWN", "NFLSHOWDOWN"],
  ["pgaweekend", "pgaweekend"],
  ["nfl", "nfl"],
])("shows the key %s as %s", (key, shown) => {
  expect(shownKey(key)).toBe(shown);
});

describe.each(SLATES)("%s is football", (key) => {
  const football = modelOf("nfl");
  const slate = modelOf(key);

  it("words the start as kickoff", () => {
    expect(firstStartKey(slate)).toBe("nfl");
    const start = slate.contest.startTime;
    const before = Date.parse(start ?? "") - 60_000;
    expect(notStarted(slate, before).sub).toBe("first kickoff, in 1 minute");
    expect(opensText(baseSport(key))).toBe(
      "Leverage opens at kickoff, when lineups are revealed.",
    );
  });

  it("counts a VIP's minutes out of the football total", () => {
    const [first] = slate.vips;
    const [expected] = football.vips;
    if (!first || !expected) throw new Error("No VIP");
    expect(vipFacts(slate, first)).toEqual(vipFacts(football, expected));
    expect(vipFacts(slate, first)[1]?.sub).toBe("of 540");
  });

  it("draws lineup rows with football's positions, points cap and kickoff reveal", () => {
    const players = slate.vips[0]?.players ?? [];
    const options = { golf: false, contestState: "live" } as const;
    expect(lineupView(players, { ...options, sport: key })).toEqual(
      lineupView(players, { ...options, sport: "nfl" }),
    );
    const hidden = players.map((player) =>
      Object.assign(structuredClone(player), { locked: true }),
    );
    const view = lineupView(hidden, { ...options, sport: key });
    expect(view).toEqual(lineupView(hidden, { ...options, sport: "nfl" }));
    expect(JSON.stringify(view)).toContain("revealed at kickoff");
  });

  it("gives a pool position its football hue", () => {
    expect(positionChip(key, "QB")).toEqual(positionChip("nfl", "QB"));
    expect(positionChip(key, "QB").hue).toBe("blue");
  });

  it("replays with football's positions and points cap", () => {
    const rows = replayLineup(replay({ sport: key }), vip(), 5);
    expect(rows).toEqual(replayLineup(replay({ sport: "nfl" }), vip(), 5));
  });
});
