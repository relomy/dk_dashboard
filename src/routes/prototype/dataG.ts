// PROTOTYPE (throwaway): G's player shape, plus the sport/colour params.
import type { GameStatus } from "../../lib/liveModel";
import type { ValueIcon } from "../../lib/types";
import { playersFor, type MockPlayer, type Mode } from "./data";
import { golfPlayers } from "./dataGolf";
import { nflPlayers } from "./dataNfl";

export type Sport = "nba" | "nfl" | "golf";
export type ColorMode = "none" | "team" | "game" | "position";
export const SPORTS: Sport[] = ["nba", "nfl", "golf"];
export const COLORS: ColorMode[] = ["none", "team", "game", "position"];
export const WIDTHS = [390, 360] as const;

export interface GPlayer {
  /** NBA/NFL slot code; the golfer's leaderboard position for golf. */
  slot: string;
  name: string;
  fp: number;
  own: number;
  value: number;
  icon: ValueIcon | null;
  /** Line 2 left: the box score, or a golfer's to-par line. */
  stats: string;
  /** Line 1 after the name: "ATL @ BOS"; empty for golf. */
  matchup: string;
  status: GameStatus;
  /** Word before the clock ("Thru" for golf). */
  clockLabel?: string;
  clock: string | null;
  team: string | null;
  /** Same string for every player in one game; null for golf. */
  game: string | null;
}

const gameOf = (matchup: string) =>
  matchup
    .split(/ @ | vs /)
    .sort()
    .join("-");

const fromNba = (p: MockPlayer): GPlayer => ({
  slot: p.slot,
  name: p.name,
  fp: p.points,
  own: p.own,
  value: p.value,
  icon: p.icon,
  stats: p.stats,
  matchup: p.matchup,
  status: p.status,
  clock: p.clock,
  team: p.matchup.slice(0, 3).trim(),
  game: gameOf(p.matchup),
});

export function playersForSport(sport: Sport, mode: Mode): GPlayer[] {
  if (sport === "nfl") return nflPlayers(mode);
  if (sport === "golf") return golfPlayers(mode);
  return playersFor(mode).map(fromNba);
}

export const shownFp = (p: GPlayer) =>
  p.status === "pre-game" ? "–" : p.fp.toFixed(2);
