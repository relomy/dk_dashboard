import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import type { LiveGolfSummary, LivePoolPlayer } from "../../lib/liveModel";
import {
  captainFigure,
  leadText,
  paceTier,
  positionChip,
  ridersText,
  splitRiders,
  type LeadFigure,
} from "../../lib/playerList";
import { VipAvatar, type AvatarVip } from "./atoms";
import { PositionChip } from "./cardAtoms";
import { golfLeadColumns } from "./golfPlayersColumns";
import { OwnPie } from "./OwnPie";
import { Figure, GameLine, PlayerNameCell } from "./PlayerCells";
import {
  NAME_CELL,
  NARROW,
  SHOWS,
  UNDER,
  type ColumnContext,
  type PlayerColumn,
} from "./playerColumns";
import { TIER_TONE } from "./tierTone";

/** The sorted number is larger and bolder. */
const LEAD = "text-[17px] font-[650] tracking-[-0.02em] text-foreground";

/** Before the contest starts only the salary is known. */
function figure(
  player: LivePoolPlayer,
  key: Exclude<LeadFigure, "salary">,
  { contestState }: ColumnContext,
): string | null {
  return contestState === "upcoming" ? "" : leadText(player, key);
}

const chipColumn: PlayerColumn = {
  key: "pos",
  header: "Pos",
  quietHeader: true,
  align: "left",
  render: (player, { sport }) => (
    <PositionChip chip={positionChip(sport, player.position)} />
  ),
};

const GAME: PlayerColumn = {
  key: "game",
  header: "Game",
  align: "left",
  shows: SHOWS.game,
  cellClass: "text-[13px] text-muted-foreground",
  render: (player) => (
    <span className="flex items-center gap-1.5">
      <GameLine player={player} />
    </span>
  ),
};

const salaryColumn = (shows: string): PlayerColumn => ({
  key: "salary",
  header: "Salary",
  align: "right",
  sortKey: "salary",
  shows,
  render: (player, { lead }) => (
    <span
      className={lead === "salary" ? LEAD : "text-[13px] text-muted-foreground"}
    >
      <Figure text={leadText(player, "salary")} />
    </span>
  ),
});

const OWN: PlayerColumn = {
  key: "own",
  header: "Own",
  align: "right",
  sortKey: "own",
  render: (player, context) => {
    const text = figure(player, "own", context);
    const lead = context.lead === "own";
    if (text === "") return null;
    return (
      <span className={cn("inline-flex items-center gap-[7px]", lead && LEAD)}>
        <OwnPie
          pct={player.ownershipPct}
          className={lead ? "size-3.5" : undefined}
        />
        <Figure text={text} />
      </span>
    );
  },
};

const CAPTAINS: PlayerColumn = {
  key: "cpt",
  header: "Cpt",
  align: "right",
  render: (player) => {
    const share = captainFigure(player.captainOwnershipPct);
    return (
      <span className={cn(share?.low && "text-muted-foreground")}>
        <Figure text={share?.text ?? null} />
      </span>
    );
  },
};

const POINTS: PlayerColumn = {
  key: "points",
  header: "Points",
  align: "right",
  sortKey: "points",
  render: (player, context) => {
    const share =
      context.mostPoints > 0 ? (player.points ?? 0) / context.mostPoints : 0;
    const lead = context.lead === "points";
    return (
      <span
        className={cn(lead && LEAD)}
        // Heavier with the score; the sorted column is heaviest.
        style={{ fontWeight: lead ? 700 : Math.round(480 + share * 200) }}
      >
        <Figure text={figure(player, "points", context)} />
      </span>
    );
  },
};

const VALUE: PlayerColumn = {
  key: "value",
  header: "Value",
  align: "right",
  sortKey: "value",
  render: (player, context) => {
    const text = figure(player, "value", context);
    const lead = context.lead === "value";
    const tier = paceTier(player, context.golf);
    return (
      <span className={cn("font-semibold", lead && LEAD)}>
        <span
          className={cn(
            text && tier && tier !== "unknown" && TIER_TONE[tier].text,
          )}
        >
          <Figure text={text} />
        </span>
      </span>
    );
  },
};

/** Below 620px of table, 3 or more VIPs show as this many avatars and "+N". */
const NARROW_ROOM = 2;

/** The "+N" for VIPs without an avatar; its title and label name them. */
function moreVips(vips: AvatarVip[], className: string) {
  if (vips.length === 0) return null;
  const text = ridersText(vips, "Also on");
  const names = vips.map((vip) => vip.name).join(", ");
  return (
    <span
      role="img"
      aria-label={text}
      title={vips.some((vip) => vip.captain) ? text : names}
      className={cn("ml-1 text-xs", className)}
    >
      +{vips.length}
    </span>
  );
}

/**
 * Up to 4 avatars, else 3 and "+N"; a narrow table keeps 1 or 2, else 2 and "+N". Each avatar links
 * to its VIP. Captains come first, inside an outline; a narrow table puts the others under it, so the
 * names keep their room.
 */
const VIPS: PlayerColumn = {
  key: "vips",
  header: "VIPs",
  align: "left",
  render: (player, { vipsOf, avatarHref }) => {
    const vips = vipsOf(player);
    const { shown, rest } = splitRiders(vips);
    const narrowRest = vips.length > NARROW_ROOM ? vips.slice(NARROW_ROOM) : [];
    const captains = shown.filter((vip) => vip.captain);
    const avatar = (vip: AvatarVip, at: number) => {
      const label = vip.captain ? `${vip.name}, captain` : vip.name;
      return (
        <Link
          key={vip.key}
          to={{ search: avatarHref(vip) }}
          title={label}
          aria-label={label}
          className={cn(
            "grid h-9 w-[26px] shrink-0 place-items-center rounded-md [--focus-offset:-2px]",
            at >= NARROW_ROOM && narrowRest.length > 0 && NARROW.hidden,
            captains.length > 0 && "@max-[620px]:h-7",
            vip.captain && "@max-[620px]:w-6",
          )}
        >
          <VipAvatar
            name={vip.name}
            index={vip.index}
            className="size-6 rounded-full text-[9px]"
          />
        </Link>
      );
    };
    return (
      <span
        className={cn(
          "flex items-center",
          captains.length > 0 &&
            "@max-[620px]:flex-wrap @max-[620px]:gap-y-0.5 @max-[620px]:py-0.5",
        )}
      >
        {captains.length > 0 ? (
          <span
            data-captains
            className="cpt-rainbow mr-1.5 flex h-7 shrink-0 items-center rounded-full pl-2 @max-[620px]:mr-0 @max-[620px]:pl-1"
          >
            <span
              aria-hidden="true"
              className="text-[10px] font-bold @max-[620px]:text-[9px] @min-[620px]:mr-0.5"
            >
              CPT
            </span>
            {captains.map(avatar)}
          </span>
        ) : null}
        <span className="flex items-center">
          {shown
            .slice(captains.length)
            .map((vip, at) => avatar(vip, captains.length + at))}
          {moreVips(narrowRest, NARROW.only)}
          {moreVips(rest, NARROW.hidden)}
        </span>
      </span>
    );
  },
};

const DEFAULT_COLUMNS: PlayerColumn[] = [
  chipColumn,
  {
    key: "player",
    header: "Player",
    align: "left",
    sortKey: "name",
    cellClass: NAME_CELL.game,
    render: (player) => (
      <PlayerNameCell
        player={player}
        under={<GameLine player={player} />}
        underClass={UNDER.game}
      />
    ),
  },
  GAME,
  salaryColumn(SHOWS.salary),
  OWN,
  POINTS,
  VALUE,
  VIPS,
];

/**
 * The desktop table's columns for a sport: golf's leaderboard, or every other sport's table. With
 * `captains`, Cpt follows Own and
 * Value gives way first.
 */
export function playersColumns(
  golf: LiveGolfSummary | null,
  captains: boolean,
): PlayerColumn[] {
  const columns = golf
    ? [
        ...golfLeadColumns(golf.cutInPlay),
        salaryColumn(SHOWS.golfSalary),
        OWN,
        POINTS,
        VALUE,
        VIPS,
      ]
    : DEFAULT_COLUMNS;
  if (!captains) return columns;
  return columns.flatMap((column) => {
    if (column === OWN) return [column, CAPTAINS];
    // Cpt takes Value's room in a narrow table, so the names keep theirs.
    if (column === VALUE) return [{ ...column, shows: SHOWS.value }];
    return [column];
  });
}
