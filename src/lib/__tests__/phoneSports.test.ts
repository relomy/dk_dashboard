import { describe, expect, it } from "vitest";
import {
  game,
  phoneSnapshot,
  SNAPSHOT_AT,
  sport,
} from "../../test/phoneSportsTestKit";
import { interpretSnapshot, isSupportedSnapshot } from "../interpretedSnapshot";
import { buildPhoneSports, phoneSportLabel } from "../phoneSports";

function one(key: string, payload: ReturnType<typeof sport>) {
  const snapshot = { ...phoneSnapshot(), sports: { [key]: payload } };
  const read = interpretSnapshot(snapshot);
  if (!isSupportedSnapshot(read)) throw new Error("Unsupported snapshot");
  const [built] = buildPhoneSports(read, Date.parse(SNAPSHOT_AT), () => null);
  return built;
}

const playing = (team: string, minutes?: number) => ({
  name: `${team} ${minutes ?? "no clock"}`,
  team,
  game_status: "In-Progress",
  time_remaining_minutes: minutes,
});

const played = (built: ReturnType<typeof one>) =>
  built.progress.map((segment) => segment.played);

describe("phone sport names", () => {
  it.each([
    ["nflshowdown", "NFL Showdown"],
    ["nflafternoon", "NFL Afternoon"],
    ["golf", "Golf"],
    ["pgashowdown", "PGA Showdown"],
    ["nba", "NBA"],
  ])("reads %s as %s", (key, label) => {
    expect(phoneSportLabel(key)).toBe(label);
  });
});

describe("phone game line", () => {
  it.each([
    ["counts live games", ["live", "live", "upcoming"], "2 games live", true],
    ["counts games to come", ["final", "upcoming"], "1 game to come", false],
    ["says in progress", ["final", "unknown"], "In progress", false],
    ["says live with no games", [], "Live", true],
  ])("%s", (_, states, line, live) => {
    const games = states.map((state, i) => game(i, `A${i}`, `H${i}`, state));
    expect(one("nfl", sport({ games }))).toMatchObject({ line, live });
  });
});

describe("slate progress", () => {
  const slate = [
    game(1, "A", "B", "upcoming"),
    game(2, "C", "D", "live"),
    game(3, "E", "F", "final"),
    game(4, "G", "H", "live"),
    game(5, "I", "J", "unknown"),
  ];

  it("orders a segment a game: finished, live, then to come", () => {
    const built = one(
      "nba",
      sport({ games: slate, players: [playing("C", 12), playing("D", 12)] }),
    );
    expect(played(built)).toEqual([1, 0.75, null, 0]);
  });

  it.each([
    ["differs between players", [playing("C", 12), playing("D", 9)]],
    ["is above regulation", [playing("C", 49)]],
    ["is missing", [playing("C")]],
  ])("claims no share where the clock %s", (_, players) => {
    const built = one("nba", sport({ games: slate, players }));
    expect(played(built)).toEqual([1, null, null, 0]);
  });

  it("gives a sport without a game clock segments from status alone", () => {
    const built = one(
      "mlb",
      sport({ games: slate, players: [playing("C", 12)] }),
    );
    expect(played(built)).toEqual([1, null, null, 0]);
  });

  it("uses the variant's regulation length", () => {
    const games = [game(1, "C", "D", "live")];
    const built = one(
      "nflafternoon",
      sport({ games, players: [playing("C", 15)] }),
    );
    expect(played(built)).toEqual([0.75]);
  });

  it.each([
    ["the feed has no games", sport()],
    [
      "no game is live or finished",
      sport({ games: [game(1, "A", "B", "upcoming")] }),
    ],
    [
      "the contest is finished",
      sport({ state: "completed", games: [game(1, "A", "B", "final")] }),
    ],
  ])("shows no line when %s", (_, payload) => {
    expect(one("nfl", payload).progress).toEqual([]);
  });
});
