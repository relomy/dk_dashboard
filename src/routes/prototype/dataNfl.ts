// PROTOTYPE (throwaway): mock NFL classic lineup with a BUF stack and a MIA bring-back.
import type { GameStatus } from "../../lib/liveModel";
import type { Mode } from "./data";
import type { GPlayer } from "./dataG";

type Row = Omit<GPlayer, "status" | "clock" | "game" | "team"> & {
  team: string;
  opp: string;
  home: boolean;
  /** Live-state box score and fantasy points. */
  live: { fp: number; value: number; stats: string };
};

const GAMES: Record<string, { status: GameStatus; clock: string | null }> = {
  "BUF-MIA": { status: "in-progress", clock: "Q3 8:12" },
  "DAL-PHI": { status: "final", clock: null },
  "ATL-TB": { status: "pre-game", clock: "4:25p" },
  "KC-LV": { status: "in-progress", clock: "Q1 3:40" },
  "BAL-CIN": { status: "in-progress", clock: "Q4 2:10" },
};

const R = (
  slot: string,
  name: string,
  team: string,
  opp: string,
  home: boolean,
  fp: number,
  own: number,
  value: number,
  stats: string,
  live: Row["live"],
): Row => ({
  slot,
  name,
  team,
  opp,
  home,
  fp,
  own,
  value,
  icon: null,
  stats,
  matchup: `${team} ${home ? "vs" : "@"} ${opp}`,
  live,
});

const ROWS: Row[] = [
  R(
    "QB",
    "Josh Allen",
    "BUF",
    "MIA",
    false,
    31.42,
    24.31,
    4.2,
    "28/37, 311 yds, 3 TD, 41 rush",
    { fp: 17.8, value: 2.4, stats: "15/21, 172 yds, 1 TD, 24 rush" },
  ),
  R(
    "RB",
    "Saquon Barkley",
    "PHI",
    "DAL",
    true,
    27.9,
    33.08,
    3.9,
    "24 car, 142 yds, 2 TD, 3 rec",
    { fp: 27.9, value: 3.9, stats: "24 car, 142 yds, 2 TD, 3 rec" },
  ),
  R(
    "RB",
    "Bijan Robinson",
    "ATL",
    "TB",
    true,
    21.3,
    28.7,
    3.1,
    "19 car, 96 yds, 1 TD, 5 rec",
    { fp: 0, value: 0, stats: "No stats yet" },
  ),
  R(
    "WR",
    "Khalil Shakir",
    "BUF",
    "MIA",
    false,
    18.6,
    9.84,
    3.4,
    "8 rec, 96 yds, 1 TD",
    { fp: 9.2, value: 1.7, stats: "4 rec, 52 yds" },
  ),
  R(
    "WR",
    "Keon Coleman",
    "BUF",
    "MIA",
    false,
    14.2,
    6.12,
    3.0,
    "5 rec, 72 yds, 1 TD",
    { fp: 4.7, value: 1.0, stats: "2 rec, 27 yds" },
  ),
  R(
    "WR",
    "Tyreek Hill",
    "MIA",
    "BUF",
    true,
    22.5,
    41.55,
    3.6,
    "9 rec, 131 yds, 1 TD",
    { fp: 12.4, value: 2.0, stats: "5 rec, 74 yds" },
  ),
  R(
    "TE",
    "Travis Kelce",
    "KC",
    "LV",
    true,
    16.8,
    66.2,
    3.3,
    "7 rec, 78 yds, 1 TD",
    { fp: 5.3, value: 1.0, stats: "3 rec, 33 yds" },
  ),
  R(
    "FLEX",
    "Derrick Henry",
    "BAL",
    "CIN",
    false,
    24.6,
    15.4,
    3.8,
    "22 car, 128 yds, 2 TD",
    { fp: 19.1, value: 3.0, stats: "17 car, 101 yds, 2 TD" },
  ),
  R(
    "DST",
    "Eagles",
    "PHI",
    "DAL",
    true,
    12.0,
    11.9,
    2.9,
    "4 sck, 2 int, 1 TD",
    { fp: 12.0, value: 2.9, stats: "4 sck, 2 int, 1 TD" },
  ),
];

export function nflPlayers(mode: Mode): GPlayer[] {
  const out: GPlayer[] = [];
  for (const { opp, live, ...r } of ROWS) {
    const game = [r.team, opp].sort().join("-");
    const g =
      mode === "live" ? GAMES[game] : { status: "final" as const, clock: null };
    const l = mode === "live" ? live : {};
    out.push({ ...r, ...l, game, status: g.status, clock: g.clock });
  }
  return out;
}
