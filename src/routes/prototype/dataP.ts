// PROTOTYPE (throwaway): mock player POOLS for variant P (the Players tab), not a lineup.
// FLAG: as in the real data, only VIP-held players carry a projection (`rt_projection`); every unheld player has
// none, so unheld rows in live games show the outlined no-projection pill. Sorted by ownership, descending,
// which is the Players tab's default sort (PlayersView: { key: "own", dir: "desc" }).
import { formatToPar } from "../../lib/format";
import type { GameStatus } from "../../lib/liveModel";
import type { Mode } from "./data";
import type { Sport } from "./dataG";
import { NBA, NBA_GAMES } from "./dataPNba";
import { NFL, NFL_GAMES } from "./dataPNfl";
import { VIPS, type Game, type PPlayer, type Row } from "./dataPShared";

export { VIPS, type PPlayer };

const IN_PROGRESS_FRACTION = 0.6;

function teamPool(rows: Row[], games: Record<string, Game>, mode: Mode) {
  return rows.map(
    ([slot, name, team, opp, home, fpF, own, salary, vi, statsF, statsL]) => {
      const game = [team, opp].sort().join("-");
      const g: Game =
        mode === "live" ? games[game] : { status: "final", clock: null };
      const fp =
        g.status === "final"
          ? fpF
          : g.status === "pre-game"
            ? 0
            : Math.round(fpF * IN_PROGRESS_FRACTION * 100) / 100;
      const p: PPlayer = {
        slot,
        name,
        fp,
        own,
        value: Math.round((fp / (salary / 1000)) * 10) / 10,
        icon: null,
        stats: g.status === "final" ? statsF : statsL,
        matchup: `${team} ${home ? "vs" : "@"} ${opp}`,
        status: g.status,
        clock: g.clock,
        team,
        game,
        salary,
        projection: vi.length ? Math.round(fpF * 1.04 * 10) / 10 : null,
        vips: vi.map((i) => VIPS[i]),
      };
      return p;
    },
  );
}

type Golfer = {
  name: string;
  own: number;
  salary: number;
  vi: number[];
  fin: [string, number, number, number, number]; // pos, to par, today, FP, win %
  live: [
    string | null,
    number | null,
    number | null,
    string,
    number,
    GameStatus,
    number,
  ]; // pos, to par, today, thru, FP, status, win %
};
const GOLF: Golfer[] = [
  {
    name: "Scottie Scheffler",
    own: 41.2,
    salary: 10400,
    vi: [0, 2],
    fin: ["1", -17, -6, 112.5, 100],
    live: ["1", -14, -4, "11", 84.5, "in-progress", 38.4],
  },
  {
    name: "Rory McIlroy",
    own: 27.6,
    salary: 9600,
    vi: [1],
    fin: ["T3", -12, -3, 98, 0],
    live: ["T3", -11, -2, "14", 76, "in-progress", 9.7],
  },
  {
    name: "Xander Schauffele",
    own: 19.7,
    salary: 9300,
    vi: [],
    fin: ["T7", -9, -2, 87.5, 0],
    live: ["T7", -9, -2, "F", 87.5, "final", 3.1],
  },
  {
    name: "Ludvig Aberg",
    own: 12.4,
    salary: 7900,
    vi: [3],
    fin: ["T12", -7, 0, 71, 0],
    live: ["T9", -8, -1, "6", 38.5, "in-progress", 2.2],
  },
  {
    name: "Collin Morikawa",
    own: 15.1,
    salary: 8700,
    vi: [],
    fin: ["T5", -10, -4, 92, 0],
    live: ["T5", -10, -3, "13", 71, "in-progress", 5.4],
  },
  {
    name: "Viktor Hovland",
    own: 9.8,
    salary: 8200,
    vi: [],
    fin: ["T15", -6, -1, 66, 0],
    live: ["T14", -6, -1, "F", 66, "final", 1.4],
  },
  {
    name: "Tommy Fleetwood",
    own: 8.15,
    salary: 6900,
    vi: [2],
    fin: ["T20", -5, 1, 64.5, 0],
    live: [null, null, null, "1:20p", 0, "pre-game", 0.8],
  },
  {
    name: "Shane Lowry",
    own: 6.4,
    salary: 7100,
    vi: [],
    fin: ["T24", -4, 0, 58, 0],
    live: [null, null, null, "1:30p", 0, "pre-game", 0.4],
  },
  {
    name: "Wyndham Clark",
    own: 3.62,
    salary: 6600,
    vi: [],
    fin: ["MC", 3, 2, 41, 0],
    live: ["T58", 2, 1, "9", 22.5, "in-progress", 0],
  },
  {
    name: "Sepp Straka",
    own: 5.2,
    salary: 6800,
    vi: [],
    fin: ["T30", -3, 1, 52, 0],
    live: ["T31", -3, 0, "F", 52, "final", 0.1],
  },
  {
    name: "Tyrrell Hatton",
    own: 4.7,
    salary: 7000,
    vi: [],
    fin: ["T18", -5, -2, 61, 0],
    live: ["T17", -5, -2, "4", 24, "in-progress", 0.6],
  },
  {
    name: "Min Woo Lee",
    own: 2.1,
    salary: 6200,
    vi: [],
    fin: ["T41", -1, 2, 44, 0],
    live: [null, null, null, "12:50p", 0, "pre-game", 0.1],
  },
];

const pct = (n: number) => `${Math.round(n * 10) / 10}%`;

function golfPool(mode: Mode) {
  const liveMode = mode === "live";
  return GOLF.map((g) => {
    const [pos, toPar, today, thru, lfp, status, win] = g.live;
    const [fpos, ftoPar, ftoday, ffp, fwin] = g.fin;
    const st = liveMode ? status : "final";
    const fp = liveMode ? lfp : ffp;
    const line = [
      formatToPar(liveMode ? toPar : ftoPar),
      (liveMode ? today : ftoday) === null
        ? null
        : `Today ${formatToPar(liveMode ? today : ftoday)}`,
      `Win ${pct(liveMode ? win : fwin)}`,
    ].filter(Boolean);
    const teeOff = st === "pre-game";
    const p: PPlayer = {
      slot: (liveMode ? pos : fpos) ?? "–",
      name: g.name,
      fp,
      own: g.own,
      value: Math.round((fp / (g.salary / 1000)) * 10) / 10,
      icon: null,
      stats: teeOff ? `Tee ${thru} · ${line.at(-1)}` : line.join(" · "),
      matchup: "",
      status: st,
      clockLabel: teeOff ? undefined : "Thru",
      clock: teeOff ? null : liveMode ? thru : "F",
      team: null,
      game: null,
      salary: g.salary,
      projection: null,
      vips: g.vi.map((i) => VIPS[i]),
    };
    return p;
  });
}

export function poolForP(sport: Sport, mode: Mode): PPlayer[] {
  const all =
    sport === "golf"
      ? golfPool(mode)
      : sport === "nfl"
        ? teamPool(NFL, NFL_GAMES, mode)
        : teamPool(NBA, NBA_GAMES, mode);
  return all.sort((a, b) => b.own - a.own);
}
