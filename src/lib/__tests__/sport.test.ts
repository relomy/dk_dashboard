import { describe, expect, it } from "vitest";
import { asSupportedSnapshot } from "./supportedSnapshot";
import { replay, vip } from "./replayTestKit";
import { renamedSport, SLATES } from "../../test/nflSlateKit";
import { ownershipPanel } from "../ownershipPanel";
import { opensText } from "../leverageView";
import { buildLiveModel } from "../liveModel";
import { lineupView } from "../lineupRows";
import { firstStartKey, notStarted } from "../panel";
import { vipFacts } from "../panelFacts";
import { positionChip } from "../playerList";
import { replayLineup } from "../replayLineup";
import { baseSport, sportKeyLabel, sportName } from "../sport";

function modelOf(key: string) {
  const result = buildLiveModel(asSupportedSnapshot(renamedSport(key)), key);
  if (result.kind !== "ready") throw new Error("Not renderable");
  return result.model;
}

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
    ["NFLPrimetime", "NFL Primetime"],
    ["NFLAfternoonTurbo", "NFL Afternoon Turbo"],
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
  expect(sportKeyLabel(key)).toBe(shown);
});

describe.each(SLATES)("%s is football", (key, name) => {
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

  it(`reads ${name} and words ownership as football does`, () => {
    expect(sportName(key)).toBe(name);
    const upcoming = (model: typeof slate) =>
      ownershipPanel({
        ...model,
        contest: { ...model.contest, state: "upcoming" },
      });
    expect(upcoming(slate)).toEqual(upcoming(football));
    expect(JSON.stringify(upcoming(slate))).toContain(
      "Ownership opens at kickoff",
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
