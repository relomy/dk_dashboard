import { cn } from "@/lib/utils";
import { DASH, formatPct, formatToPar } from "../../lib/format";
import {
  liveGolfLabel,
  shownChances,
  thruOrTeeTime,
} from "../../lib/livePresentation";
import { FuzzyMatchMark, ValueIconMark } from "./atoms";
import type { PhoneDetail, PlayerColumn } from "./playersLayout";

// Golf's own columns and phone items. The shared columns (Salary to VIPs) stay in playersLayout.

/** Golf's own numeric columns pad less, so the table fits a 1440 px desktop. */
const GOLF_CELL = "px-1.5 py-1.5 text-right font-mono text-xs tabular-nums";

const GOLF_POS: PlayerColumn = {
  key: "pos",
  header: "Pos",
  align: "left",
  headerClass: "px-2",
  cellClass: "px-2 py-1.5 font-mono text-[11px] text-muted-foreground",
  render: (player) => player.liveGolf?.position ?? DASH,
};

/** Golfers have no team, so golf's Player cell has no team chip. */
const GOLF_PLAYER: PlayerColumn = {
  key: "player",
  header: "Player",
  align: "left",
  cellClass: "px-3 py-1.5",
  sortKey: "name",
  render: (player) => (
    <div className="flex items-center gap-2">
      <span
        className={cn(
          "whitespace-nowrap",
          player.gameStatus === "final" && "text-muted-foreground",
        )}
      >
        {player.name}
      </span>
      <FuzzyMatchMark match={player.liveGolf?.fuzzyMatch} />
      <ValueIconMark icon={player.valueIcon} />
    </div>
  ),
};

const TO_PAR: PlayerColumn = {
  key: "to-par",
  header: "To Par",
  align: "right",
  headerClass: "px-1.5 whitespace-nowrap",
  cellClass: GOLF_CELL,
  render: (player) => formatToPar(player.liveGolf?.scoreToPar ?? null),
};

const TODAY: PlayerColumn = {
  key: "today",
  header: "Today",
  align: "right",
  headerClass: "px-1.5 whitespace-nowrap",
  cellClass: GOLF_CELL,
  render: (player) => formatToPar(player.liveGolf?.today ?? null),
};

const THRU: PlayerColumn = {
  key: "thru",
  header: "Thru",
  align: "right",
  headerClass: "px-1.5",
  cellClass:
    "px-1.5 py-1.5 text-right font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums",
  render: (player) => thruOrTeeTime(player.liveGolf) ?? DASH,
};

/** Top-5 and Top-20 show from Tailwind's 2xl (1536 px) up. */
const WIDE_ONLY: ReadonlySet<string> = new Set(["top5Pct", "top20Pct"]);

/** One column per shown chance. */
function chanceColumns(cutInPlay: boolean): PlayerColumn[] {
  return shownChances(cutInPlay).map(({ field, label }) => {
    const wide = WIDE_ONLY.has(field);
    return {
      key: field,
      header: label,
      align: "right",
      headerClass: cn(
        "px-1.5 whitespace-nowrap",
        wide && "hidden 2xl:table-cell",
      ),
      cellClass: cn(GOLF_CELL, wide && "hidden 2xl:table-cell"),
      render: (player) => formatPct(player.liveGolf?.[field] ?? null),
    };
  });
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

/** The phone's line under a golfer's name. */
export const golfPhoneLine: PhoneDetail = (player) => (
  <span>{liveGolfLabel(player.liveGolf, { toPar: true }) ?? DASH}</span>
);

/** A golfer's score for today, when DataGolf sent one. */
const todayDetail: PhoneDetail = ({ liveGolf }) =>
  liveGolf && liveGolf.today !== null ? (
    <span>Today {formatToPar(liveGolf.today)}</span>
  ) : null;

/** A golfer's chances on one line. */
function chancesDetail(cutInPlay: boolean): PhoneDetail {
  return ({ liveGolf }) =>
    liveGolf ? (
      <span>
        {shownChances(cutInPlay)
          .map(({ field, label }) => `${label} ${formatPct(liveGolf[field])}`)
          .join(" · ")}
      </span>
    ) : null;
}

/** A touch screen shows no tooltip, so the opened row spells the matched name out. */
const dataGolfNameDetail: PhoneDetail = (player) =>
  player.liveGolf?.fuzzyMatch?.dgName ? (
    <span>DataGolf: {player.liveGolf.fuzzyMatch.dgName}</span>
  ) : null;

/** Golf's phone items that sit between the matchup and the game status. */
export function golfPhoneDetails(cutInPlay: boolean): PhoneDetail[] {
  return [todayDetail, chancesDetail(cutInPlay), dataGolfNameDetail];
}
