import { describe, expect, it } from "vitest";
import {
  formatFigure,
  groupSwing,
  opensText,
  spreadPins,
  verdictOf,
  verdictSentence,
} from "../leverageView";
import type { LiveLineupPlayer } from "../liveModel";

const slot = (name: string, locked = false) =>
  ({ name, playerKey: name, locked }) as LiveLineupPlayer;

const swing = (
  name: string,
  gameStatus: LiveLineupPlayer["gameStatus"] = "in-progress",
) => ({ name, playerKey: name, gameStatus });

const groups = (
  lineup: LiveLineupPlayer[] | null,
  players: ReturnType<typeof swing>[],
) =>
  groupSwing(lineup, players).map(
    (group) => [group.side, group.players.map((row) => row.name)] as const,
  );

describe("groupSwing", () => {
  const locked = [slot("Mine"), slot("LOCKED", true)];

  it("says Have when the lineup has the player, whatever their game status", () => {
    for (const status of ["pre-game", "in-progress", "final", null] as const)
      expect(groups(locked, [swing("Mine", status)])).toEqual([
        ["have", ["Mine"]],
      ]);
  });

  it("says Fade when the lineup lacks the player and has no locked slot", () => {
    for (const status of ["pre-game", null] as const)
      expect(groups([slot("Mine")], [swing("Other", status)])).toEqual([
        ["fade", ["Other"]],
      ]);
  });

  it("says Fade when the player's game has started, locked slots or not", () => {
    for (const status of ["in-progress", "final"] as const)
      expect(groups(locked, [swing("Other", status)])).toEqual([
        ["fade", ["Other"]],
      ]);
  });

  it("says Not known yet where a locked slot could hide the player", () => {
    for (const status of ["pre-game", null] as const)
      expect(groups(locked, [swing("Other", status)])).toEqual([
        ["unknown", ["Other"]],
      ]);
  });

  it("orders Fade, Have, then Not known yet, keeping the feed's order within each", () => {
    expect(
      groups(locked, [
        swing("Later", "pre-game"),
        swing("Mine"),
        swing("B"),
        swing("A"),
      ]),
    ).toEqual([
      ["fade", ["B", "A"]],
      ["have", ["Mine"]],
      ["unknown", ["Later"]],
    ]);
  });

  it("makes one list when nothing is revealed or there is no lineup", () => {
    for (const lineup of [null, [], [slot("LOCKED", true)]])
      expect(groups(lineup, [swing("A"), swing("B", "pre-game")])).toEqual([
        ["all", ["A", "B"]],
      ]);
  });
});

describe("groupSwing matching", () => {
  const rostered = (name: string, playerKey: string | null) =>
    [{ name, playerKey, locked: false }] as LiveLineupPlayer[];
  const sideOf = (
    lineup: LiveLineupPlayer[],
    name: string,
    playerKey: string | null,
  ) => groupSwing(lineup, [{ name, playerKey, gameStatus: null }])[0].side;

  it("matches by player_key when both sides carry one, whatever the names", () => {
    expect(sideOf(rostered("Rams ", "nfl:rams"), "LA Rams", "nfl:rams")).toBe(
      "have",
    );
    expect(sideOf(rostered("Jets", "nfl:jets"), "Jets", "nfl:jets-2")).toBe(
      "fade",
    );
  });

  it("falls back to the name with surrounding whitespace ignored", () => {
    expect(sideOf(rostered("Rams ", null), "Rams", "nfl:rams")).toBe("have");
  });
});

describe("verdictOf", () => {
  it("is chalkier above the field and rarer below it, by whole points", () => {
    expect(verdictOf(258, 216)).toEqual({ kind: "chalkier", difference: 42 });
    expect(verdictOf(182, 216)).toEqual({ kind: "rarer", difference: 34 });
  });

  it("is level under half a point, and not at half a point", () => {
    expect(verdictOf(216.49, 216).kind).toBe("level");
    expect(verdictOf(215.51, 216).kind).toBe("level");
    expect(verdictOf(216.5, 216)).toEqual({ kind: "chalkier", difference: 1 });
    expect(verdictOf(246.39, 246.89).kind).toBe("rarer");
  });
});

describe("words", () => {
  it("counts locked slots, or says some are uncounted when the figure is partial", () => {
    expect(verdictSentence("level", "A", 1, true)).toMatch(
      /field's\. 1 locked slot isn't counted\.$/,
    );
    expect(verdictSentence("level", "A", 4, true)).toMatch(
      / 4 locked slots aren't counted\.$/,
    );
    expect(verdictSentence("level", "A", 0, true)).toMatch(
      / Some slots aren't counted\.$/,
    );
    expect(verdictSentence("level", "A", 0, false)).toMatch(/field's\.$/);
  });

  it("names the start in the sport's own word", () => {
    expect(opensText("cfb")).toContain("at kickoff");
    expect(opensText("soc")).toContain("at kickoff");
    expect(opensText("nba")).toContain("at tip-off");
    expect(opensText("mlb")).toContain("at first pitch");
    expect(opensText("nhl")).toBe(
      "Leverage opens when games start and lineups are revealed.",
    );
  });

  it("gives a decimal only to a figure that has one", () => {
    expect(formatFigure(369)).toBe("369");
    expect(formatFigure(369.44)).toBe("369.4");
  });
});

describe("spreadPins", () => {
  const options = { gap: 26, margin: 13 };
  const spread = (targets: number[], width = 328) =>
    spreadPins(targets, width, options);

  function expectApartAndInside(centres: number[], width: number, gap = 26) {
    const sorted = [...centres].sort((a, b) => a - b);
    expect(sorted[0]).toBeGreaterThanOrEqual(13);
    expect(sorted.at(-1)).toBeLessThanOrEqual(width - 13);
    for (let i = 1; i < sorted.length; i += 1)
      expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(gap - 0.001);
  }

  it("leaves pins with room at their own figures", () => {
    expect(spread([50, 200, 100])).toEqual([50, 200, 100]);
  });

  it("parts crowded pins around their middle, in the order given", () => {
    expect(spread([205, 195])).toEqual([213, 187]);
  });

  it("keeps six equal figures apart and inside either end", () => {
    for (const at of [0, 164, 328])
      expectApartAndInside(spread(Array.from({ length: 6 }, () => at)), 328);
  });

  it("closes the gap rather than leave the bar when there is no room for it", () => {
    expectApartAndInside(
      spread(Array.from({ length: 20 }, () => 100)),
      328,
      15.8,
    );
  });
});
