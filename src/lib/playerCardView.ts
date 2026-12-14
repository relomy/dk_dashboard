import { formatPoints, formatPointsShort, formatValue } from "./format";
import type { LiveLineupPlayer } from "./liveModelTypes";
import { cardClockText } from "./livePlayers";
import {
  slotChip,
  valuePillState,
  type SlotChip,
  type ValuePillState,
} from "./playerCard";

export interface CardOwn {
  /** "NN.N", "100" for values that round to 100.0, or "—" when ownership is missing. */
  text: string;
  /** The word after the figure: "% own", or "own" when ownership is missing and the cell shows "—". */
  label: string;
  /** Tint band 0–2 (floor to 20 points, capped); null when ownership is missing, which is not 0%. */
  step: 0 | 1 | 2 | null;
}

export interface CardPill {
  state: ValuePillState;
  /** "N.N", or "—" when there is no value. */
  text: string;
  /** "val" beside the pill; null when the pill is hidden, so no label stands alone. */
  label: string | null;
}

export interface CardStatLine {
  text: string;
  /** True for the "No stats yet" placeholder, which the card mutes further. */
  placeholder: boolean;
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
  /** The stat line; "No stats yet" while the game is live or yet to start; null for a final player, or one the pool lacks, with none. */
  statLine: CardStatLine | null;
  /** True once the game is final: the card is dimmed. */
  dimmed: boolean;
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
  const pill = valuePillState({
    sport,
    slot: player.slot,
    gameStatus: player.gameStatus,
    value,
    projection: player.projection,
    salary: player.salary,
  });
  const stats = player.stats;
  return {
    // A player the pool lacks has no slot: a neutral dash chip keeps the row aligned.
    chip: player.slot.trim()
      ? slotChip(sport, player.slot)
      : { label: "—", hue: "none", captain: false },
    name: player.name,
    valueIcon: player.valueIcon,
    matchup: player.matchup,
    live,
    clock: live ? cardClockText(player.clock) : null,
    points: formatPoints(player.points),
    own:
      own === null
        ? { text: "—", label: "own", step: null }
        : {
            text: own >= 99.95 ? "100" : formatPointsShort(own),
            label: "% own",
            step: ownStep(own),
          },
    pill: {
      state: pill,
      text: value === null ? "—" : formatValue(value),
      label: pill.kind === "hidden" ? null : "val",
    },
    statLine: stats
      ? { text: stats, placeholder: false }
      : player.gameStatus === "in-progress" || player.gameStatus === "pre-game"
        ? { text: "No stats yet", placeholder: true }
        : null,
    dimmed: player.gameStatus === "final",
  };
}
