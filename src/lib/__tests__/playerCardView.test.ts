import { describe, expect, it } from "vitest";
import { playerCardView, type LiveLineupPlayer } from "../liveModel";

const PLAYER: LiveLineupPlayer = {
  key: "QB-0",
  slot: "QB",
  name: "Test Guy",
  playerKey: "test:0",
  locked: false,
  gameStatus: "in-progress",
  points: 12.5,
  projection: 20,
  clock: "21m",
  matchup: "vs. MIZZ",
  ownershipPct: 31.5,
  value: 4.5,
  salary: 5000,
  valueIcon: null,
  stats: "2 TD",
  liveGolf: null,
};

function view(patch: Partial<LiveLineupPlayer> = {}, sport = "nfl") {
  return playerCardView({ ...PLAYER, ...patch }, { sport });
}

describe("matchupShort", () => {
  it("shortens away and home matchups for the 360px card", () => {
    expect(view({ matchup: "at LAL" }).matchupShort).toBe("@LAL");
    expect(view({ matchup: "vs. ORL" }).matchupShort).toBe("vs ORL");
    expect(view({ matchup: "MIL@OKC" }).matchupShort).toBe("MIL@OKC");
    expect(view({ matchup: "at NO" }).matchupShort).toBe("@NO");
    expect(view({ matchup: "vs. ATL" }).matchupShort).toBe("vs ATL");
    expect(view({ matchup: null }).matchupShort).toBeNull();
  });

  it("passes a status or event name through unchanged", () => {
    for (const text of ["Final", "In-Progress", "Bank of Utah Championship"]) {
      expect(view({ matchup: text }).matchupShort).toBe(text);
    }
  });
});

describe("playerCardView", () => {
  it("shows a live player's dot, clock, stats, ownership and value", () => {
    expect(view()).toMatchObject({
      name: "Test Guy",
      matchup: "vs. MIZZ",
      live: true,
      clock: "21m",
      points: "12.50",
      own: { text: "31.5", label: "% own", step: 1 },
      pill: { text: "4.5", label: "val", state: { kind: "live-projected" } },
      statLine: { text: "2 TD", placeholder: false },
      dimmed: false,
    });
    expect(view().chip).toMatchObject({ label: "QB", captain: false });
  });

  it("dims a final player, drops the clock and shows the actual value", () => {
    expect(
      view({ gameStatus: "final", clock: "Final", stats: null }),
    ).toMatchObject({
      live: false,
      clock: null,
      dimmed: true,
      pill: { text: "4.5", label: "val", state: { kind: "final" } },
      statLine: null,
    });
  });

  it("hides the pill and its label before the game, and shows no value", () => {
    expect(
      view({ gameStatus: "pre-game", clock: null, value: 0, points: 0 }),
    ).toMatchObject({
      live: false,
      clock: null,
      dimmed: false,
      pill: { text: "—", label: null, state: { kind: "hidden" } },
    });
  });

  it("marks the Showdown Captain", () => {
    expect(view({ slot: "CPT" }).chip).toMatchObject({
      label: "CPT",
      captain: true,
    });
  });

  it("reads missing ownership as a dash, not 0%", () => {
    expect(view({ ownershipPct: null }).own).toEqual({
      text: "—",
      label: "own",
      step: null,
    });
    expect(view({ ownershipPct: 0 }).own).toEqual({
      text: "0.0",
      label: "% own",
      step: 0,
    });
  });

  it("shows 100% ownership as 100 in the top band", () => {
    expect(view({ ownershipPct: 100 }).own).toEqual({
      text: "100",
      label: "% own",
      step: 2,
    });
    expect(view({ ownershipPct: 99.96 }).own.text).toBe("100");
    expect(view({ ownershipPct: 99.94 }).own.text).toBe("99.9");
  });

  it("does not throw on a null salary", () => {
    expect(view({ salary: null, projection: null }).pill.text).toBe("4.5");
  });

  it("shows a live player with no stats as 'No stats yet'", () => {
    expect(view({ stats: null }).statLine).toEqual({
      text: "No stats yet",
      placeholder: true,
    });
  });

  it("shows a pre-game player with no stats as 'No stats yet'", () => {
    expect(view({ stats: null, gameStatus: "pre-game" }).statLine).toEqual({
      text: "No stats yet",
      placeholder: true,
    });
  });

  it("shows a final player with no stats as nothing", () => {
    expect(view({ stats: null, gameStatus: "final" }).statLine).toBeNull();
  });

  it("keeps a final player's stats", () => {
    expect(view({ gameStatus: "final" }).statLine).toEqual({
      text: "2 TD",
      placeholder: false,
    });
  });

  it("has no clock for a live player whose clock is null", () => {
    expect(view({ clock: null })).toMatchObject({ live: true, clock: null });
  });

  it("builds a Trains-shaped card: pool position, no projection, no stats", () => {
    expect(
      view({
        slot: "RB",
        projection: null,
        clock: null,
        stats: null,
        gameStatus: "in-progress",
      }),
    ).toMatchObject({
      chip: { label: "RB", hue: "orange" },
      live: true,
      clock: null,
      pill: { state: { kind: "live-outlined" }, text: "4.5" },
      statLine: { placeholder: true },
    });
  });

  it("builds a golf card view without throwing", () => {
    const golf = view(
      {
        slot: "G",
        gameStatus: null,
        clock: "Masters",
        stats: null,
        liveGolf: {
          position: "T5",
          scoreToPar: -3,
          today: -1,
          thru: "9",
          teeTime: null,
          makeCutPct: null,
          winPct: 4,
          top5Pct: 20,
          top10Pct: 35,
          top20Pct: 60,
          fuzzyMatch: { dgName: "Rory McIlroy" },
        },
      },
      " Golf ",
    );
    expect(golf).toMatchObject({
      chip: { label: "G", hue: "none" },
      live: false,
    });
  });

  it("shows a player the pool lacks as a dash chip with no stat line", () => {
    expect(
      view({ slot: "", gameStatus: null, points: null, stats: null }),
    ).toMatchObject({
      chip: { label: "—", hue: "none", captain: false },
      statLine: null,
      live: false,
    });
  });

  it("drops a plain In-Progress status as the clock", () => {
    expect(view({ clock: "In-Progress" }).clock).toBeNull();
    expect(view({ clock: "Delayed" }).clock).toBe("Delayed");
  });
});
