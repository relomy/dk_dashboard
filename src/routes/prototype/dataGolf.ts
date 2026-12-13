// PROTOTYPE (throwaway): mock golf lineup mirroring GolferLiveGolf (position, to par, today, thru/tee time, chances).
import { formatToPar } from "../../lib/format";
import type { GameStatus } from "../../lib/liveModel";
import type { Mode } from "./data";
import type { GPlayer } from "./dataG";

interface Golfer {
  name: string;
  fp: number;
  own: number;
  value: number;
  final: { pos: string; toPar: number; today: number; winPct: number };
  live: {
    pos: string | null;
    toPar: number | null;
    today: number | null;
    thru: string;
    winPct: number;
    fp: number;
    value: number;
    status: GameStatus;
  };
}

const GOLFERS: Golfer[] = [
  {
    name: "Scottie Scheffler",
    fp: 112.5,
    own: 41.2,
    value: 10.8,
    final: { pos: "1", toPar: -17, today: -6, winPct: 100 },
    live: {
      pos: "1",
      toPar: -14,
      today: -4,
      thru: "11",
      winPct: 38.4,
      fp: 84.5,
      value: 8.1,
      status: "in-progress",
    },
  },
  {
    name: "Rory McIlroy",
    fp: 98.0,
    own: 27.6,
    value: 10.2,
    final: { pos: "T3", toPar: -12, today: -3, winPct: 0 },
    live: {
      pos: "T3",
      toPar: -11,
      today: -2,
      thru: "14",
      winPct: 9.7,
      fp: 76.0,
      value: 7.9,
      status: "in-progress",
    },
  },
  {
    name: "Xander Schauffele",
    fp: 87.5,
    own: 19.7,
    value: 9.4,
    final: { pos: "T7", toPar: -9, today: -2, winPct: 0 },
    live: {
      pos: "T7",
      toPar: -9,
      today: -2,
      thru: "F",
      winPct: 3.1,
      fp: 87.5,
      value: 9.4,
      status: "final",
    },
  },
  {
    name: "Ludvig Aberg",
    fp: 71.0,
    own: 12.4,
    value: 9.0,
    final: { pos: "T12", toPar: -7, today: 0, winPct: 0 },
    live: {
      pos: "T9",
      toPar: -8,
      today: -1,
      thru: "6",
      winPct: 2.2,
      fp: 38.5,
      value: 4.9,
      status: "in-progress",
    },
  },
  {
    name: "Tommy Fleetwood",
    fp: 64.5,
    own: 8.15,
    value: 9.3,
    final: { pos: "T20", toPar: -5, today: 1, winPct: 0 },
    live: {
      pos: null,
      toPar: null,
      today: null,
      thru: "1:20p",
      winPct: 0.8,
      fp: 0,
      value: 0,
      status: "pre-game",
    },
  },
  {
    name: "Wyndham Clark",
    fp: 41.0,
    own: 3.62,
    value: 6.2,
    final: { pos: "MC", toPar: 3, today: 2, winPct: 0 },
    live: {
      pos: "T58",
      toPar: 2,
      today: 1,
      thru: "9",
      winPct: 0.0,
      fp: 22.5,
      value: 3.4,
      status: "in-progress",
    },
  },
];

const pct = (n: number) => `${Math.round(n * 10) / 10}%`;

export function golfPlayers(mode: Mode): GPlayer[] {
  return GOLFERS.map((g) => {
    const live = mode === "live";
    const pos = live ? g.live.pos : g.final.pos;
    const toPar = live ? g.live.toPar : g.final.toPar;
    const today = live ? g.live.today : g.final.today;
    const win = live ? g.live.winPct : g.final.winPct;
    const stats = [
      formatToPar(toPar),
      today === null ? null : `Today ${formatToPar(today)}`,
      `Win ${pct(win)}`,
    ]
      .filter(Boolean)
      .join(" · ");
    return {
      slot: pos ?? "–",
      name: g.name,
      fp: live ? g.live.fp : g.fp,
      own: g.own,
      value: live ? g.live.value : g.value,
      icon: null,
      stats,
      matchup: "",
      status: live ? g.live.status : "final",
      clockLabel: live && g.live.status === "pre-game" ? undefined : "Thru",
      clock: live ? g.live.thru : "F",
      team: null,
      game: null,
    };
  });
}
