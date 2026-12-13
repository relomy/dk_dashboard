import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DASH, formatPct, formatPoints, formatToPar } from "../../lib/format";
import type { LiveGolfSummary, LivePoolPlayer } from "../../lib/liveModel";
import type { PoolSort, PoolSortKey } from "../../lib/livePlayersQuery";
import {
  liveGolfLabel,
  shownChances,
  thruOrTeeTime,
  visibleValue,
} from "../../lib/livePresentation";
import {
  FuzzyMatchMark,
  GameStatusDot,
  OwnCell,
  TeamChip,
  ValueIconMark,
  ValuePill,
  VipAvatars,
  type AvatarVip,
} from "./atoms";
import { formatSalary, GAME_STATUS_LABEL } from "./presentation";

/** What a cell needs besides its player. */
export interface ColumnContext {
  vipsOf: (player: LivePoolPlayer) => AvatarVip[];
  avatarHref: (vip: AvatarVip) => string;
}

/** A column of the desktop table. */
export interface PlayerColumn {
  key: string;
  header: string;
  render: (player: LivePoolPlayer, context: ColumnContext) => ReactNode;
  align: "left" | "right";
  /** Classes of the body cell. */
  cellClass: string;
  /** Extra classes of the header cell. */
  headerClass?: string;
  /** The `title` of the body cell. */
  cellTitle?: (player: LivePoolPlayer) => string;
  /** Set on a header that sorts. */
  sortKey?: PoolSortKey;
}

/** One item of the phone's opened row; null when it doesn't apply to the player. */
export type PhoneDetail = (player: LivePoolPlayer) => ReactNode;

/** What the Players view shows for a sport: the desktop table, and the phone's line and opened row. */
export interface PlayersLayout {
  /** The desktop table's columns, in order. */
  columns: PlayerColumn[];
  /** The phone's line under the player's name. */
  phoneLine: (player: LivePoolPlayer) => ReactNode;
  /** The phone's opened-row items in order, before the VIPs. */
  phoneDetails: PhoneDetail[];
}

/** What the Players table and the phone list both take. */
export interface RowsProps {
  layout: PlayersLayout;
  rows: LivePoolPlayer[];
  sort: PoolSort;
  onSort: (key: PoolSortKey) => void;
  vipsOf: (player: LivePoolPlayer) => AvatarVip[];
  avatarHref: (vip: AvatarVip) => string;
}

const MONO_CELL = "px-3 py-1.5 text-right font-mono text-xs tabular-nums";

const POS: PlayerColumn = {
  key: "pos",
  header: "Pos",
  align: "left",
  cellClass: "px-3 py-1.5 font-mono text-[11px] text-muted-foreground",
  render: (player) => player.position,
};

const PLAYER: PlayerColumn = {
  key: "player",
  header: "Player",
  align: "left",
  cellClass: "px-3 py-1.5",
  sortKey: "name",
  render: (player) => (
    <div className="flex items-center gap-2">
      <TeamChip team={player.team} />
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

const GAME: PlayerColumn = {
  key: "game",
  header: "Game",
  align: "left",
  headerClass: "whitespace-nowrap",
  cellClass: "px-3 py-1.5 text-xs whitespace-nowrap text-muted-foreground",
  cellTitle: (player) => player.matchup,
  render: (player) =>
    player.gameStatus ? (
      <span className="flex items-center gap-1.5">
        <GameStatusDot status={player.gameStatus} />
        <span className="sr-only lg:not-sr-only">
          {GAME_STATUS_LABEL[player.gameStatus]}
        </span>
      </span>
    ) : (
      DASH
    ),
};

const SALARY: PlayerColumn = {
  key: "salary",
  header: "Salary",
  align: "right",
  sortKey: "salary",
  headerClass: "hidden lg:table-cell",
  cellClass:
    "hidden px-3 py-1.5 text-right font-mono text-xs text-muted-foreground tabular-nums lg:table-cell",
  render: (player) => formatSalary(player.salary),
};

const OWN: PlayerColumn = {
  key: "own",
  header: "Own",
  align: "right",
  sortKey: "own",
  cellClass: "px-1 py-1",
  render: (player) => <OwnCell own={player.ownershipPct} />,
};

const POINTS: PlayerColumn = {
  key: "points",
  header: "Pts",
  align: "right",
  sortKey: "points",
  cellClass: "px-3 py-1.5 text-right font-mono font-semibold tabular-nums",
  render: (player) => formatPoints(player.points),
};

const VALUE: PlayerColumn = {
  key: "value",
  header: "Value",
  align: "right",
  sortKey: "value",
  cellClass: "px-3 py-1.5 text-right",
  render: (player) => <ValuePill value={visibleValue(player)} />,
};

const VIPS: PlayerColumn = {
  key: "vips",
  header: "VIPs",
  align: "left",
  cellClass: "px-3 py-1.5",
  render: (player, { vipsOf, avatarHref }) => (
    <VipAvatars vips={vipsOf(player)} hrefFor={avatarHref} />
  ),
};

const salaryDetail: PhoneDetail = (player) => (
  <span>{formatSalary(player.salary)}</span>
);

const matchupDetail: PhoneDetail = (player) => <span>{player.matchup}</span>;

/** The game's status, unless the matchup already says it. */
const statusDetail: PhoneDetail = (player) =>
  player.gameStatus &&
  GAME_STATUS_LABEL[player.gameStatus].toLowerCase() !==
    player.matchup.toLowerCase() ? (
    <span>{GAME_STATUS_LABEL[player.gameStatus]}</span>
  ) : null;

/** Today's non-golf layout. */
const DEFAULT_LAYOUT: PlayersLayout = {
  columns: [POS, PLAYER, GAME, SALARY, OWN, POINTS, VALUE, VIPS],
  phoneLine: (player) => (
    <>
      {player.position} · {player.team}
    </>
  ),
  phoneDetails: [salaryDetail, matchupDetail, statusDetail],
};

const GOLF_POS: PlayerColumn = {
  ...POS,
  render: (player) => player.liveGolf?.position ?? DASH,
};

const TO_PAR: PlayerColumn = {
  key: "to-par",
  header: "To Par",
  align: "right",
  headerClass: "whitespace-nowrap",
  cellClass: MONO_CELL,
  render: (player) => formatToPar(player.liveGolf?.scoreToPar ?? null),
};

const TODAY: PlayerColumn = {
  key: "today",
  header: "Today",
  align: "right",
  headerClass: "whitespace-nowrap",
  cellClass: MONO_CELL,
  render: (player) => formatToPar(player.liveGolf?.today ?? null),
};

const THRU: PlayerColumn = {
  key: "thru",
  header: "Thru",
  align: "right",
  cellClass:
    "px-3 py-1.5 text-right font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums",
  render: (player) => thruOrTeeTime(player.liveGolf) ?? DASH,
};

/** One column per shown chance. */
function chanceColumns(cutInPlay: boolean): PlayerColumn[] {
  return shownChances(cutInPlay).map(({ field, label }) => ({
    key: field,
    header: `${label} %`,
    align: "right",
    headerClass: "whitespace-nowrap",
    cellClass: MONO_CELL,
    render: (player) => formatPct(player.liveGolf?.[field] ?? null),
  }));
}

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

/** The Players view's layout for a sport: golf's leaderboard, or every other sport's table. */
export function playersLayout(golf: LiveGolfSummary | null): PlayersLayout {
  if (!golf) return DEFAULT_LAYOUT;
  return {
    columns: [
      GOLF_POS,
      PLAYER,
      TO_PAR,
      TODAY,
      THRU,
      ...chanceColumns(golf.cutInPlay),
      SALARY,
      OWN,
      POINTS,
      VALUE,
      VIPS,
    ],
    phoneLine: (player) => (
      <span>{liveGolfLabel(player.liveGolf, { toPar: true }) ?? DASH}</span>
    ),
    phoneDetails: [
      salaryDetail,
      matchupDetail,
      todayDetail,
      chancesDetail(golf.cutInPlay),
      dataGolfNameDetail,
      statusDetail,
    ],
  };
}
