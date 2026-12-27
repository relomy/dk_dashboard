import { formatPct, formatToPar } from "../../lib/format";
import {
  type GolfChance,
  shownChances,
  thruOrTeeTime,
} from "../../lib/livePresentation";
import { golfRound } from "../../lib/playerList";
import { Figure, PlayerNameCell } from "./PlayerCells";
import { NAME_CELL, SHOWS, UNDER, type PlayerColumn } from "./playerColumns";

// Golf's own columns. The shared columns (Salary to VIPs) stay in playersLayout.

/** Golf's columns pad less, so the table fits a 1440px desktop. */
const GOLF_CELL = "text-[13px] text-muted-foreground";

/** A golfer's figure, or a dash that says the feed did not send it. */
const figure = <T,>(
  value: T | null | undefined,
  format: (value: T) => string,
) => (
  <Figure text={value === null || value === undefined ? null : format(value)} />
);

const GOLF_POS: PlayerColumn = {
  key: "pos",
  header: "Pos",
  align: "left",
  cellClass: "text-xs font-[650]",
  render: (player) => <Figure text={player.liveGolf?.position ?? null} />,
};

const GOLF_PLAYER: PlayerColumn = {
  key: "player",
  header: "Player",
  align: "left",
  sortKey: "name",
  cellClass: NAME_CELL.golfRound,
  render: (player) => (
    <PlayerNameCell
      player={player}
      under={<span className="truncate">{golfRound(player)}</span>}
      underClass={UNDER.golfRound}
    />
  ),
};

const TO_PAR: PlayerColumn = {
  key: "to-par",
  header: "To par",
  align: "right",
  cellClass: "text-sm font-semibold",
  render: (player) => figure(player.liveGolf?.scoreToPar, formatToPar),
};

const TODAY: PlayerColumn = {
  key: "today",
  header: "Today",
  align: "right",
  shows: SHOWS.golfRound,
  cellClass: GOLF_CELL,
  render: (player) => figure(player.liveGolf?.today, formatToPar),
};

const THRU: PlayerColumn = {
  key: "thru",
  header: "Thru",
  align: "right",
  shows: SHOWS.golfRound,
  cellClass: GOLF_CELL,
  render: (player) => <Figure text={thruOrTeeTime(player.liveGolf)} />,
};

/** When each chance shows. Leaving a chance out here takes it off the table. */
const CHANCE_SHOWS: Record<GolfChance["field"], string> = {
  makeCutPct: SHOWS.golfCut,
  winPct: SHOWS.golfLikely,
  top5Pct: SHOWS.golfDeep,
  top10Pct: SHOWS.golfLikely,
  top20Pct: SHOWS.golfDeep,
};

/** One column per shown chance. */
function chanceColumns(cutInPlay: boolean): PlayerColumn[] {
  return shownChances(cutInPlay).map(({ field, label }) => ({
    key: field,
    header: label.replace("-", " "),
    align: "right",
    shows: CHANCE_SHOWS[field],
    cellClass: GOLF_CELL,
    render: (player) => figure(player.liveGolf?.[field], formatPct),
  }));
}

/** Golf's columns before the shared Salary to VIPs columns. */
export function golfLeadColumns(cutInPlay: boolean): PlayerColumn[] {
  return [
    GOLF_POS,
    GOLF_PLAYER,
    TO_PAR,
    TODAY,
    THRU,
    ...chanceColumns(cutInPlay),
  ];
}
