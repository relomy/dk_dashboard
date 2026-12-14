import { formatPoints, formatPointsShort, formatValue } from "./format";
import type { LiveLineupPlayer } from "./liveModelTypes";
import { liveGolfLabel } from "./livePresentation";
import {
  slotChip,
  valuePillState,
  type SlotChip,
  type ValuePillState,
} from "./playerCard";

export interface CardOwn {
  /** "NN.N", "100" for values that round to 100.0, or "—" when ownership is missing. */
  text: string;
  /** Tint band 0–2 (floor to 20 points, capped); null when ownership is missing, which is not 0%. */
  step: 0 | 1 | 2 | null;
}

export interface CardPill {
  state: ValuePillState;
  /** "N.N", or "—" when there is no value. */
  text: string;
}

export interface PlayerCardView {
  chip: SlotChip;
  name: string;
  valueIcon: LiveLineupPlayer["valueIcon"];
  matchup: string | null;
  /** True while the game is in progress: the card shows a status dot and the clock. */
  live: boolean;
  /** The game clock; only set while live. Final and pre-game have none, so nothing repeats "Final". */
  clock: string | null;
  points: string;
  own: CardOwn;
  pill: CardPill;
  /** The stat line, or the golfer's Live golf when there are no stats; null when neither. */
  statLine: string | null;
}

function ownStep(own: number): 0 | 1 | 2 {
  const band = Math.floor(Math.min(own, 99.99) / 20);
  return Math.min(2, Math.max(0, band)) as 0 | 1 | 2;
}

/** Everything a lineup card renders for one (unlocked) player; the card owns no rules of its own. */
export function playerCardView(
  player: LiveLineupPlayer,
  { sport }: { sport: string },
): PlayerCardView {
  const live = player.gameStatus === "in-progress";
  const own = player.ownershipPct;
  const value = player.gameStatus === "pre-game" ? null : player.value;
  return {
    chip: slotChip(sport, player.slot),
    name: player.name,
    valueIcon: player.valueIcon,
    matchup: player.matchup,
    live,
    clock: live ? player.clock : null,
    points: formatPoints(player.points),
    own:
      own === null
        ? { text: "—", step: null }
        : {
            text: own >= 99.95 ? "100" : formatPointsShort(own),
            step: ownStep(own),
          },
    pill: {
      state: valuePillState({
        sport,
        slot: player.slot,
        gameStatus: player.gameStatus,
        value,
        projection: player.projection,
        salary: player.salary,
      }),
      text: value === null ? "—" : formatValue(value),
    },
    statLine: player.stats ?? liveGolfLabel(player.liveGolf),
  };
}
