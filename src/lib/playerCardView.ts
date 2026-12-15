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

export interface CardDetail {
  /** "$5,000 · proj 20.0 · 4.0 pts/$1k", or live "$5,000 · 4.5 now · on pace 4.0"; parts the data lacks are left out. */
  line: string;
  /** Plain words for a live pill that is dotted or outlined; null on a final, pre-game or solid pill. */
  legend: string | null;
  /** "CPT · points ×1.5" on a Showdown Captain; null otherwise. */
  captainHint: string | null;
}

/** "at LAL" -> "@LAL", "vs. ORL" -> "vs ORL"; anything else (a "MIL@OKC" game) is already as short as it gets. */
export function shortMatchup(matchup: string | null): string | null {
  if (matchup === null) return null;
  const trimmed = matchup.trim();
  const away = /^at\s+(\S+)$/i.exec(trimmed);
  if (away) return `@${away[1]}`;
  const home = /^vs\.?\s+(\S+)$/i.exec(trimmed);
  if (home) return `vs ${home[1]}`;
  return matchup;
}

export interface PlayerCardView {
  chip: SlotChip;
  name: string;
  valueIcon: LiveLineupPlayer["valueIcon"];
  matchup: string | null;
  /** The matchup for a 360px card: "@LAL" for away, "vs ORL" for home; the full matchup when it has neither form. */
  matchupShort: string | null;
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
  /** What the card shows when tapped open. */
  detail: CardDetail;
}

const PILL_LEGEND = {
  "live-projected": "dotted = value so far, coloured by projected value",
  "live-outlined": "outlined = no projection",
} as const;

function cardDetail(
  player: LiveLineupPlayer,
  chip: SlotChip,
  pill: ValuePillState,
  value: number | null,
): CardDetail {
  const { salary, projection } = player;
  const hasSalary = salary !== null && salary > 0;
  const perK = (points: number) =>
    formatValue(points / ((salary as number) / 1000));
  const parts: string[] = [];
  if (salary !== null) parts.push(`$${Math.round(salary).toLocaleString()}`);
  if (player.gameStatus === "in-progress") {
    if (value !== null) parts.push(`${formatValue(value)} now`);
    if (pill.kind === "live-projected" && projection !== null && hasSalary) {
      parts.push(`on pace ${perK(projection)}`);
    }
  } else if (projection !== null) {
    parts.push(`proj ${formatPointsShort(projection)}`);
    // The pts/$1k figure is pace: a Showdown Captain has none.
    if (hasSalary && !chip.captain) parts.push(`${perK(projection)} pts/$1k`);
  }
  return {
    line: parts.join(" · "),
    legend:
      pill.kind === "live-projected" || pill.kind === "live-outlined"
        ? PILL_LEGEND[pill.kind]
        : null,
    captainHint: chip.captain ? "CPT · points ×1.5" : null,
  };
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
  // A player the pool lacks has no slot: a neutral dash chip keeps the row aligned.
  const chip: SlotChip = player.slot.trim()
    ? slotChip(sport, player.slot)
    : { label: "—", hue: "none", captain: false };
  return {
    chip,
    name: player.name,
    valueIcon: player.valueIcon,
    matchup: player.matchup,
    matchupShort: shortMatchup(player.matchup),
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
    detail: cardDetail(player, chip, pill, value),
  };
}
