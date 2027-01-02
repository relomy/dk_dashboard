import { describe, expect, it } from "vitest";
import type { LiveModel, LivePoolPlayer } from "../liveModelTypes";
import {
  barAt,
  barReading,
  notRevealed,
  ownershipPanel,
  wholeShares,
  type OwnershipChart,
} from "../ownershipPanel";

type Status = LivePoolPlayer["gameStatus"];

function player(
  name: string,
  ownershipPct: number | null,
  gameStatus: Status,
  extra: Partial<LivePoolPlayer> = {},
): LivePoolPlayer {
  return {
    key: name,
    name,
    team: "ATL",
    matchup: "at NO",
    status: undefined,
    minutesLeft: null,
    ownershipPct,
    points: 4.3,
    gameStatus,
    vipIndexes: [],
    captainVipIndexes: [],
    ...extra,
  } as LivePoolPlayer;
}

/** A VIP lineup of `slots` rows, the first `locked` of them not yet revealed. */
const vip = (slots: number, locked: number) => ({
  players: Array.from({ length: slots }, (_, index) => ({
    locked: index < locked,
  })),
});

function model(
  pool: LivePoolPlayer[],
  {
    sport = "nfl",
    state = "live",
    startTime = null,
    vips = [],
  }: {
    sport?: string;
    state?: string;
    startTime?: string | null;
    vips?: ReturnType<typeof vip>[];
  } = {},
): LiveModel {
  return {
    sport,
    pool,
    vips,
    games: [],
    liveGolf: sport === "golf" ? {} : null,
    contest: { state, startTime },
  } as never;
}

const chartOf = (value: LiveModel): OwnershipChart => {
  const { chart } = ownershipPanel(value);
  if (!chart) throw new Error("No chart");
  return chart;
};

describe("wholeShares", () => {
  it("adds to 100, giving the spare to the largest remainders", () => {
    expect(wholeShares([1, 1, 1])).toEqual([34, 33, 33]);
    expect(wholeShares([14.4, 47.3, 38.3])).toEqual([15, 47, 38]);
    expect(wholeShares([0, 0])).toEqual([0, 0]);
  });

  it("adds to 100 across many mixes", () => {
    for (let seed = 1; seed < 200; seed += 1) {
      const parts = [seed % 7, seed % 11, seed % 13, (seed % 17) + 0.35, 1];
      const total = wholeShares(parts).reduce((sum, part) => sum + part, 0);
      expect(total).toBe(100);
    }
  });
});

describe("notRevealed", () => {
  const pool = [player("A", 60, "in-progress")];

  it("is the lineup slots times 100 less the pool's ownership", () => {
    expect(notRevealed(model(pool, { vips: [vip(3, 1)] }), 250)).toBe(50);
  });

  it("claims nothing without a locked slot in a tracked lineup", () => {
    expect(notRevealed(model(pool), 60)).toBe(0);
    expect(notRevealed(model(pool, { vips: [vip(3, 0)] }), 60)).toBe(0);
  });

  it("is never negative", () => {
    expect(notRevealed(model(pool, { vips: [vip(1, 1)] }), 140)).toBe(0);
    expect(notRevealed(model(pool, { vips: [vip(1, 1)] }), 99.999999)).toBe(0);
  });

  it("is never claimed for golf or a completed contest", () => {
    const vips = [vip(6, 6)];
    expect(notRevealed(model(pool, { sport: "golf", vips }), 60)).toBe(0);
    expect(notRevealed(model(pool, { state: "completed", vips }), 60)).toBe(0);
  });
});

describe("live", () => {
  const value = model(
    [
      player("Later", 30, "pre-game"),
      player("Small", 10, "in-progress"),
      player("Done", 40, "final"),
      player("Big", 70, "in-progress"),
      player("Unowned", 0, "in-progress"),
      player("Unsent", null, "in-progress"),
    ],
    { vips: [vip(2, 1)] },
  );

  it("groups final, in play, then not started, most owned first", () => {
    expect(chartOf(value).bars.map((bar) => [bar.name, bar.tone])).toEqual([
      ["Done", "final"],
      ["Big", "in-play"],
      ["Small", "in-play"],
      ["Later", "not-started"],
    ]);
    expect(chartOf(value).hidden).toBe(50);
    expect(chartOf(value).bars.at(-1)?.points).toBeNull();
  });

  it("heads the panel with everything still to come", () => {
    const panel = ownershipPanel(value);
    expect(panel).toMatchObject({
      status: "Games under way",
      headline: "80%",
      suffix: "to come",
      sub: "of ownership hasn't finished playing",
      aside: { strong: "4", after: " players" },
    });
    expect(panel.chart?.axis).toEqual([
      { figure: 20, label: "final" },
      { figure: 40, label: "in play" },
      { figure: 15, label: "not started" },
      { figure: 25, label: "not revealed" },
    ]);
    expect(panel.chart?.description).toBe(
      "Ownership of 4 players, one bar each: 20% final, 40% in play, 15% not started, 25% not revealed. Most owned: Big, 70.0%.",
    );
  });

  it("leaves a status it does not know out of what is to come", () => {
    const panel = ownershipPanel(
      model(
        [
          player("Done", 25, "final"),
          player("Now", 25, "in-progress"),
          player("Next", 25, "pre-game"),
          player("Who", 25, null),
        ],
        { vips: [vip(2, 1)] },
      ),
    );
    expect(panel.headline).toBe("75%");
    expect(panel.chart?.bars.at(-1)?.tone).toBe("unknown");
    expect(panel.chart?.axis).toEqual([
      { figure: 13, label: "final" },
      { figure: 13, label: "in play" },
      { figure: 12, label: "not started" },
      { figure: 12, label: "status unknown" },
      { figure: 50, label: "not revealed" },
    ]);
  });

  it("names a Showdown's one game and clock", () => {
    const panel = ownershipPanel(
      model(
        [
          player("A", 60, "in-progress", {
            status: "In Progress",
            minutesLeft: 21,
          }),
        ],
        { sport: "nflshowdown" },
      ),
    );
    expect(panel.status).toBe("ATL at NO, 21m left");
  });

  it("finds the bar under a share of the width, and reads it", () => {
    const chart = chartOf(value);
    expect(barAt(chart, 0.1)).toMatchObject({ name: "Done" });
    expect(barAt(chart, 0.5)).toMatchObject({ name: "Big" });
    expect(barAt(chart, 0.9)).toBe("hidden");
    expect(barAt(chart, -0.1)).toBeNull();
    const [done] = chart.bars;
    expect(done && barReading(done)).toBe("40.0%, 4.30 pts");
    expect(barReading({ ...chart.bars[3], points: null })).toBe("30.0%");
  });
});

describe("most owned", () => {
  const owners = (status: Status) => [
    player("Top", 72, status, { vipIndexes: [0] }),
    player("Next", 20, status),
  ];

  it("names the most owned when all games are final", () => {
    const panel = ownershipPanel(
      model(owners("final"), { vips: [vip(2, 0), vip(2, 0)] }),
    );
    expect(panel).toMatchObject({
      status: "Most owned, all final",
      headline: "72.0%",
      name: "Top",
      sub: "2 players owned",
      aside: { before: "on ", strong: "1 of 2", after: " VIPs" },
    });
    expect(panel.chart?.axis).toEqual([{ figure: 100, label: "final" }]);
  });

  it("says bar height is ownership for golf", () => {
    const panel = ownershipPanel(
      model(owners(null), { sport: "golf", vips: [vip(6, 6)] }),
    );
    expect(panel.status).toBe("Most owned");
    expect(panel.sub).toBe("2 golfers owned");
    expect(panel.chart?.axis).toBe("Bar height is ownership");
    expect(panel.chart?.hidden).toBe(0);
  });

  it("says so when the feed has no game status", () => {
    const panel = ownershipPanel(model(owners(null)));
    expect(panel.chart?.axis).toBe("Game status isn't in the feed");
    expect(panel.aside).toBeNull();
    expect(panel.chart?.description).toBe(
      "Ownership of 2 players, one bar each. Game status isn't in the feed. Most owned: Top, 72.0%.",
    );
  });

  it("keeps missing ownership apart from zero", () => {
    expect(ownershipPanel(model([player("A", null, null)]))).toMatchObject({
      status: "Most owned",
      headline: null,
      sub: "Ownership isn't in the feed",
      chart: null,
    });
    expect(ownershipPanel(model([player("A", 0, null)]))).toMatchObject({
      headline: "0.0%",
      chart: null,
    });
    const partial = chartOf(
      model([player("A", null, null), player("B", 5, null)]),
    );
    expect(partial.bars.map((bar) => bar.name)).toEqual(["B"]);
  });
});

describe("before the start", () => {
  const upcoming = (sport: string, pool: LivePoolPlayer[] = []) =>
    ownershipPanel(
      model(pool, {
        sport,
        state: "upcoming",
        startTime: "2026-10-04T17:00:00Z",
      }),
    );

  it("leads with the start time and drops the count of an empty pool", () => {
    const panel = upcoming("nfl", [player("A", null, "pre-game")]);
    expect(panel.status).toBe("Not started");
    expect(panel.headline).toMatch(/^\d{1,2}:00\s[AP]M$/);
    expect(panel.aside).toMatchObject({ strong: "1", after: " player" });
    expect(upcoming("nfl").aside).toBeNull();
  });

  it("words the start for the sport", () => {
    expect(upcoming("nfl").sub).toBe("Ownership opens at kickoff");
    expect(upcoming("soc").sub).toBe("Ownership opens at kickoff");
    expect(upcoming("nba").sub).toBe("Ownership opens at the first tip-off");
    expect(upcoming("golf").sub).toBe("Ownership opens at the first tee time");
    expect(upcoming("lol").sub).toBe("Ownership opens when games start");
  });

  it("says Not started once when there is no start time", () => {
    expect(ownershipPanel(model([], { state: "upcoming" }))).toMatchObject({
      status: null,
      headline: "Not started",
    });
  });
});
