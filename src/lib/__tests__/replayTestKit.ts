import type { Replay, ReplayPlayer, ReplayVip } from "../replay";

// A replay small enough to read: five steps of five minutes, then one after twenty missed minutes.

const at = (minutes: number) =>
  new Date(Date.UTC(2026, 11, 20, 18, minutes)).toISOString();

const player = (
  name: string,
  points: (number | null)[],
  over: Partial<ReplayPlayer> = {},
): ReplayPlayer => ({
  name,
  position: "WR",
  team: "CIN",
  ownershipPct: 30,
  gameStart: at(0),
  points,
  status: points.map(() => "live"),
  ...over,
});

export function vip(over: Partial<ReplayVip> = {}): ReplayVip {
  return {
    key: "v1",
    name: "maple_run",
    points: [0, 8, 12, 10, 20, 30],
    rank: [1, 200, 90, 120, 40, 12],
    lineups: [
      {
        fromStep: 0,
        slots: [
          { slot: "CPT", playerKey: "a", multiplier: 1.5 },
          { slot: "FLEX", playerKey: null, multiplier: 1 },
        ],
      },
      {
        fromStep: 3,
        slots: [
          { slot: "CPT", playerKey: "a", multiplier: 1.5 },
          { slot: "FLEX", playerKey: "b", multiplier: 1 },
        ],
      },
    ],
    turningPoints: [],
    ...over,
  };
}

export function replay(over: Partial<Replay> = {}): Replay {
  return {
    contestId: "1",
    sport: "nfl",
    contestName: "Test Double Up",
    startTime: at(0),
    endsFinal: true,
    live: false,
    paidPlaces: 160,
    entryCount: 367,
    steps: [0, 10, 10, 11, 12, 30].map((cashPoints, i) => ({
      at: at(i < 5 ? i * 5 : 45),
      cashPoints,
      gapBefore: i === 5,
    })),
    players: {
      a: player("Ari Alder", [0, 2, 4, 5, 9, 12]),
      b: player("Bo Brook", [0, 0, 0, 0, 0, 3], {
        gameStart: at(20),
        status: [
          "upcoming",
          "upcoming",
          "upcoming",
          "upcoming",
          "live",
          "final",
        ],
      }),
    },
    vips: [vip()],
    ...over,
  };
}
