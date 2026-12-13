// PROTOTYPE (throwaway): shared types for variant P mock pools.
import type { GameStatus } from "../../lib/liveModel";
import type { AvatarVip } from "../../components/live/atoms";
import type { HPlayer } from "./dataH";

export interface PPlayer extends HPlayer {
  vips: AvatarVip[];
}

export const VIPS: AvatarVip[] = [
  { key: "mike", name: "Mike", index: 0 },
  { key: "dana", name: "Dana", index: 1 },
  { key: "sam", name: "Sam", index: 2 },
  { key: "priya", name: "Priya", index: 3 },
];

export type Game = { status: GameStatus; clock: string | null; label?: string };

/** slot, name, team, opp, home, final FP, own %, salary, VIP indexes, final stats, live stats. */
export type Row = [
  string,
  string,
  string,
  string,
  boolean,
  number,
  number,
  number,
  number[],
  string,
  string,
];
