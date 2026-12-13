// PROTOTYPE (throwaway): mock lineup, final and mid-game.
import { visibleValue } from "../../lib/livePresentation";
import type { GameStatus } from "../../lib/liveModel";
import type { ValueIcon } from "../../lib/types";

export interface MockPlayer {
  slot: string;
  name: string;
  points: number;
  own: number;
  value: number;
  icon: ValueIcon | null;
  stats: string;
  matchup: string;
  status: GameStatus;
  /** Shown in D's one line: minutes left (in progress) or tip time (pre-game). */
  clock: string | null;
}

export type Mode = "final" | "live";

const FINAL: Omit<MockPlayer, "status" | "clock">[] = [
  {
    slot: "PG",
    name: "Trae Young",
    points: 25.25,
    own: 19.66,
    value: 3.6,
    icon: "ice",
    stats: "18 pts, 9 ast, 3 reb, 4 tov",
    matchup: "ATL @ BOS",
  },
  {
    slot: "SG",
    name: "Coby White",
    points: 36.0,
    own: 67.24,
    value: 5.6,
    icon: null,
    stats: "24 pts, 5 reb, 6 ast, 4 3pm",
    matchup: "CHI vs MIA",
  },
  {
    slot: "SF",
    name: "Myron Gardner",
    points: 15.25,
    own: 11.36,
    value: 4.9,
    icon: null,
    stats: "8 pts, 6 reb, 2 stl",
    matchup: "UTA vs DEN",
  },
  {
    slot: "PF",
    name: "Anthony Davis",
    points: 41.75,
    own: 38.87,
    value: 4.5,
    icon: null,
    stats: "26 pts, 12 reb, 3 blk, 2 stl",
    matchup: "DAL @ LAL",
  },
  {
    slot: "C",
    name: "Moussa Diabate",
    points: 32.0,
    own: 65.5,
    value: 5.8,
    icon: null,
    stats: "14 pts, 15 reb, 2 blk",
    matchup: "CHA vs ORL",
  },
  {
    slot: "G",
    name: "Bones Hyland",
    points: 46.75,
    own: 64.62,
    value: 7.9,
    icon: null,
    stats: "27 pts, 7 ast, 6 3pm",
    matchup: "LAC @ PHX",
  },
  {
    slot: "F",
    name: "LeBron James",
    points: 31.0,
    own: 56.33,
    value: 4.1,
    icon: null,
    stats: "20 pts, 8 reb, 7 ast",
    matchup: "LAL vs DAL",
  },
  {
    slot: "UTIL",
    name: "Charles Bassey",
    points: 29.5,
    own: 9.61,
    value: 5.9,
    icon: null,
    stats: "12 pts, 13 reb, 3 blk",
    matchup: "SAS vs HOU",
  },
];

/** Live overrides by index: status, clock, and the mid-game points/value/stats. */
const LIVE: Record<number, Partial<MockPlayer>> = {
  0: { status: "final" },
  1: {
    status: "in-progress",
    clock: "18 min",
    points: 21.5,
    value: 3.1,
    stats: "14 pts, 3 reb, 4 ast, 2 3pm",
  },
  2: {
    status: "pre-game",
    clock: "9:30p",
    points: 0,
    value: 0,
    stats: "No stats yet",
  },
  3: {
    status: "in-progress",
    clock: "7 min",
    points: 28.25,
    value: 3.0,
    stats: "17 pts, 8 reb, 2 blk",
  },
  4: {
    status: "in-progress",
    clock: "31 min",
    points: 9.5,
    value: 1.6,
    stats: "4 pts, 5 reb",
  },
  5: {
    status: "pre-game",
    clock: "10:00p",
    points: 0,
    value: 0,
    stats: "No stats yet",
  },
  6: { status: "final" },
  7: {
    status: "in-progress",
    clock: "3 min",
    points: 24.0,
    value: 4.8,
    stats: "10 pts, 11 reb, 2 blk",
  },
};

export function playersFor(mode: Mode): MockPlayer[] {
  const out: MockPlayer[] = [];
  for (const [i, p] of FINAL.entries()) {
    out.push({
      status: "final",
      clock: null,
      ...p,
      ...(mode === "live" ? LIVE[i] : {}),
    });
  }
  return out;
}

export const pct = (n: number) => `${n.toFixed(2)}%`;

const STATUS_LABEL: Record<GameStatus, string> = {
  final: "Final",
  "in-progress": "In progress",
  "pre-game": "Pre-game",
};

export const matchupLine = (p: MockPlayer) =>
  `${p.matchup} · ${STATUS_LABEL[p.status]}${p.clock ? ` · ${p.clock}` : ""}`;

export const shownValue = (p: MockPlayer) =>
  visibleValue({ gameStatus: p.status, value: p.value });
export const shownPoints = (p: MockPlayer) =>
  p.status === "pre-game" ? "–" : p.points.toFixed(2);
