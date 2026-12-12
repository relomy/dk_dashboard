import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DASH, formatPct, formatPoints, formatToPar } from "../../lib/format";
import type { LiveGolfSummary, LivePoolPlayer } from "../../lib/liveModel";
import type { PoolSortKey } from "../../lib/livePlayersQuery";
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

/**
 * Where a column shows on a phone: `grid` is the sortable closed-row grid, `line`
 * the line under the name, `open` the opened row, `none` nowhere.
 */
export type PhoneSlot = "grid" | "line" | "open" | "none";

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
  phone: PhoneSlot;
  /** The phone grid's header, when it differs from `header`. */
  phoneLabel?: string;
  /** What the phone shows, when it differs from `render`. */
  phoneRender?: (player: LivePoolPlayer, context: ColumnContext) => ReactNode;
  /** Position among the opened row's items; the list order when equal. */
  phoneOrder?: number;
}

const MONO_CELL = "px-3 py-1.5 text-right font-mono text-xs tabular-nums";

const POS: PlayerColumn = {
  key: "pos",
  header: "Pos",
  align: "left",
  cellClass: "px-3 py-1.5 font-mono text-[11px] text-muted-foreground",
  render: (player) => player.position,
  phone: "line",
  phoneRender: (player) => (
    <>
      {player.position} · {player.team}
    </>
  ),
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
  phone: "grid",
  phoneRender: (player) => (
    <span
      className={cn(
        "flex min-w-0 items-center gap-1 text-sm",
        player.gameStatus === "final" && "text-muted-foreground",
      )}
    >
      <span className="truncate">{player.name}</span>
      <FuzzyMatchMark match={player.liveGolf?.fuzzyMatch} />
      <ValueIconMark icon={player.valueIcon} className="text-xs" />
    </span>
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
  phone: "open",
  phoneOrder: 2,
  phoneRender: (player) => (
    <>
      <span>{player.matchup}</span>
      {player.gameStatus &&
      GAME_STATUS_LABEL[player.gameStatus].toLowerCase() !==
        player.matchup.toLowerCase() ? (
        <span>{GAME_STATUS_LABEL[player.gameStatus]}</span>
      ) : null}
    </>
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
  phone: "open",
  phoneOrder: 1,
  phoneRender: (player) => <span>{formatSalary(player.salary)}</span>,
};

const OWN: PlayerColumn = {
  key: "own",
  header: "Own",
  align: "right",
  sortKey: "own",
  cellClass: "px-1 py-1",
  render: (player) => <OwnCell own={player.ownershipPct} />,
  phone: "grid",
};

const POINTS: PlayerColumn = {
  key: "points",
  header: "Pts",
  align: "right",
  sortKey: "points",
  cellClass: "px-3 py-1.5 text-right font-mono font-semibold tabular-nums",
  render: (player) => formatPoints(player.points),
  phone: "grid",
  phoneRender: (player) => (
    <span className="text-right font-mono text-sm font-semibold tabular-nums">
      {formatPoints(player.points)}
    </span>
  ),
};

const VALUE: PlayerColumn = {
  key: "value",
  header: "Value",
  align: "right",
  sortKey: "value",
  cellClass: "px-3 py-1.5 text-right",
  render: (player) => <ValuePill value={visibleValue(player)} />,
  phone: "grid",
  phoneLabel: "Val",
  phoneRender: (player) => (
    <span className="text-right">
      <ValuePill value={visibleValue(player)} />
    </span>
  ),
};

const VIPS: PlayerColumn = {
  key: "vips",
  header: "VIPs",
  align: "left",
  cellClass: "px-3 py-1.5",
  render: (player, { vipsOf, avatarHref }) => (
    <VipAvatars vips={vipsOf(player)} hrefFor={avatarHref} />
  ),
  phone: "none",
};

/** Today's non-golf table. */
const DEFAULT_COLUMNS: PlayerColumn[] = [
  POS,
  PLAYER,
  GAME,
  SALARY,
  OWN,
  POINTS,
  VALUE,
  VIPS,
];

const GOLF_POS: PlayerColumn = {
  ...POS,
  render: (player) => player.liveGolf?.position ?? DASH,
  phoneRender: (player) => (
    <span>{liveGolfLabel(player.liveGolf, { toPar: true }) ?? DASH}</span>
  ),
};

const TO_PAR: PlayerColumn = {
  key: "to-par",
  header: "To Par",
  align: "right",
  headerClass: "whitespace-nowrap",
  cellClass: MONO_CELL,
  render: (player) => formatToPar(player.liveGolf?.scoreToPar ?? null),
  phone: "none",
};

const THRU: PlayerColumn = {
  key: "thru",
  header: "Thru",
  align: "right",
  cellClass:
    "px-3 py-1.5 text-right font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums",
  render: (player) => thruOrTeeTime(player.liveGolf) ?? DASH,
  phone: "none",
};

/** One column per shown chance; the opened row lists them all on one line, from the first. */
function chanceColumns(cutInPlay: boolean): PlayerColumn[] {
  return shownChances(cutInPlay).map(({ field, label }, index) => ({
    key: field,
    header: `${label} %`,
    align: "right",
    headerClass: "whitespace-nowrap",
    cellClass: MONO_CELL,
    render: (player) => formatPct(player.liveGolf?.[field] ?? null),
    phone: index === 0 ? "open" : "none",
    phoneOrder: 3,
    phoneRender: (player) => {
      const liveGolf = player.liveGolf;
      if (!liveGolf) return null;
      const chances = shownChances(cutInPlay).map(
        (chance) => `${chance.label} ${formatPct(liveGolf[chance.field])}`,
      );
      return (
        <>
          <span>{chances.join(" · ")}</span>
          {liveGolf.fuzzyMatch?.dgName ? (
            // A touch screen shows no tooltip, so the opened row spells the name out.
            <span>DataGolf: {liveGolf.fuzzyMatch.dgName}</span>
          ) : null}
        </>
      );
    },
  }));
}

/** The Players view's columns in order: golf's leaderboard, or every other sport's table. */
export function playersColumns(golf: LiveGolfSummary | null): PlayerColumn[] {
  if (!golf) return DEFAULT_COLUMNS;
  return [
    GOLF_POS,
    PLAYER,
    TO_PAR,
    THRU,
    ...chanceColumns(golf.cutInPlay),
    GAME,
    SALARY,
    OWN,
    POINTS,
    VALUE,
    VIPS,
  ];
}
