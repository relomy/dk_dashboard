import { useId } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import type { LiveGolfSummary, LivePoolPlayer } from "../../lib/liveModel";
import {
  barOf,
  captainFigure,
  FIGURE_LABEL,
  leadText,
  playerFacts,
  playerLine,
  positionChip,
  smallText,
  paceTier,
  splitRiders,
  ridersText,
  type LeadFigure,
  type SmallFigure,
} from "../../lib/playerList";
import { FuzzyMatchMark, VipAvatar, type AvatarVip } from "./atoms";
import { Missing, PositionChip } from "./cardAtoms";
import { OwnPie } from "./OwnPie";
import {
  CPT_WIDTH,
  GAME_STATUS_LABEL,
  SMALL_WIDTHS,
  vipColorClass,
  vipInitials,
} from "./presentation";
import { HeatIcon } from "./rowIcons";
import { TIER_TONE } from "./tierTone";

/** What every row of the list shares. */
export interface RowContext {
  sport: string;
  golf: LiveGolfSummary | null;
  showdown: boolean;
  lead: LeadFigure;
  small: SmallFigure[];
  /** The leading figure's largest in the pool. */
  scale: number;
  vipsOf: (player: LivePoolPlayer) => AvatarVip[];
  avatarHref: (vip: AvatarVip) => string;
}

/** The number the list is sorted by, growing in size and weight with it. */
function Lead({
  player,
  lead,
  fill,
}: {
  player: LivePoolPlayer;
  lead: LeadFigure;
  fill: number;
}) {
  const text = leadText(player, lead);
  return (
    <span
      className="flex items-center justify-end gap-[7px] leading-[22px] tracking-[-0.035em]"
      style={{
        fontSize: `${16 + fill * 10}px`,
        fontWeight: Math.round(500 + fill * 190),
      }}
    >
      {text === "" ? null : (
        <>
          {lead === "own" ? (
            <OwnPie pct={player.ownershipPct} className="size-3.5" />
          ) : null}
          <span className="sr-only">{FIGURE_LABEL[lead]} </span>
          {text === null ? <Missing /> : <span>{text}</span>}
        </>
      )}
    </span>
  );
}

function Small({
  player,
  figure,
  golf,
  className,
}: {
  player: LivePoolPlayer;
  figure: SmallFigure;
  golf: boolean;
  className: string | undefined;
}) {
  const text = smallText(player, figure);
  const tier = figure === "value" ? paceTier(player, golf) : null;
  const low =
    figure === "cpt" && captainFigure(player.captainOwnershipPct)?.low;
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-end gap-[5px] text-foreground",
        low && "text-muted-foreground",
        figure === "value" && "font-semibold",
        figure === "points" && "font-medium",
        className,
      )}
    >
      {text === "" ? null : (
        <>
          {figure === "own" ? <OwnPie pct={player.ownershipPct} /> : null}
          <span className="sr-only">
            {figure === "cpt" ? "captain ownership" : FIGURE_LABEL[figure]}{" "}
          </span>
          {text === null ? (
            <Missing />
          ) : (
            <span
              className={cn(tier && tier !== "unknown" && TIER_TONE[tier].text)}
            >
              {text}
            </span>
          )}
        </>
      )}
    </span>
  );
}

/** A filled dot for a game in progress, a ring for one to come; final needs none. */
export function StatusDot({
  status,
}: {
  status: LivePoolPlayer["gameStatus"];
}) {
  if (status !== "in-progress" && status !== "pre-game") return null;
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "size-[7px] shrink-0 rounded-full",
          status === "in-progress"
            ? "bg-game-in-progress"
            : "ring-[1.5px] ring-game-pre-game ring-inset",
        )}
      />
      <span className="sr-only">{GAME_STATUS_LABEL[status]} </span>
    </>
  );
}

/** A VIP's small circle in a closed row. */
function Rider({ vip }: { vip: AvatarVip }) {
  return (
    <span
      className={cn(
        "grid size-[18px] place-items-center rounded-full text-[8px] font-bold text-vip-foreground",
        vipColorClass(vip.index),
      )}
    >
      {vipInitials(vip.name)}
    </span>
  );
}

/**
 * Up to 4 avatars, else 3 and "+N", never links. Without a captain they are one labelled picture.
 * With one, the captains sit in an outline and it and the rest wrap as two whole groups.
 */
function Riders({ vips }: { vips: AvatarVip[] }) {
  if (vips.length === 0) return null;
  const { shown, rest } = splitRiders(vips);
  const captains = shown.filter((vip) => vip.captain);
  const others = shown.filter((vip) => !vip.captain);
  const circles = (group: AvatarVip[]) =>
    group.map((vip) => <Rider key={vip.key} vip={vip} />);
  const more =
    rest.length > 0 ? (
      <span className="ml-0.5 text-xs">+{rest.length}</span>
    ) : null;
  const groupClass = "ml-[3px] flex shrink-0 items-center gap-0.5";
  if (captains.length === 0) {
    return (
      <span
        role="img"
        aria-label={ridersText(vips, "On")}
        className={groupClass}
      >
        {circles(others)}
        {more}
      </span>
    );
  }
  return (
    <>
      <span className="sr-only">{ridersText(vips, "On")}</span>
      {/* The negative margin keeps the row as tall as one without a captain. */}
      <span
        aria-hidden="true"
        data-captains
        className={cn(
          groupClass,
          "cpt-rainbow -my-0.5 h-[22px] rounded-full pr-px pl-1.5",
        )}
      >
        <span className="mr-0.5 text-[9px] font-bold text-foreground">CPT</span>
        {circles(captains)}
      </span>
      {others.length > 0 || more ? (
        <span aria-hidden="true" className={groupClass}>
          {circles(others)}
          {more}
        </span>
      ) : null}
    </>
  );
}

function Opened({
  player,
  context,
  vips,
}: {
  player: LivePoolPlayer;
  context: RowContext;
  vips: AvatarVip[];
}) {
  const dgName = player.liveGolf?.fuzzyMatch?.dgName;
  return (
    <>
      <dl className="grid grid-cols-3 gap-x-2 gap-y-2.5 pt-0.5 pr-4 pb-4 pl-16">
        {playerFacts(player, context.golf).map((item) => (
          <div key={item.label}>
            <dt className="text-xs text-muted-foreground">{item.label}</dt>
            <dd
              className={cn(
                "text-[15px] leading-5 font-semibold",
                item.tier &&
                  item.tier !== "unknown" &&
                  TIER_TONE[item.tier].text,
              )}
            >
              {item.text ?? <Missing />}
            </dd>
          </div>
        ))}
      </dl>
      {dgName ? (
        <p className="pr-4 pb-3 pl-16 text-[13px] text-muted-foreground">
          DataGolf: {dgName}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-1.5 pr-4 pb-3.5 pl-16">
        {vips.length === 0 ? (
          <span className="text-[13px] text-muted-foreground">On no VIP</span>
        ) : (
          vips.map((vip) => (
            <Link
              key={vip.key}
              to={{ search: context.avatarHref(vip) }}
              className="flex h-9 items-center gap-[7px] rounded-full border border-foreground/[0.13] pr-3 pl-1.5 text-[13px] font-[550]"
            >
              <VipAvatar
                name={vip.name}
                index={vip.index}
                className="size-6 rounded-full text-[9px]"
              />
              {vip.name}
              {vip.captain ? (
                <span className="text-[11px] font-bold">CPT</span>
              ) : null}
            </Link>
          ))
        )}
      </div>
    </>
  );
}

/** A player as an unboxed two-line row that opens on its own. */
export function PlayerRow({
  player,
  context,
  dimmed,
  open,
  picked,
  unheld,
  onToggle,
}: {
  player: LivePoolPlayer;
  context: RowContext;
  dimmed: boolean;
  open: boolean;
  /** Kept from the strip above. */
  picked: boolean;
  /** No VIP has the player, so the line under the row is grey. */
  unheld: boolean;
  onToggle: () => void;
}) {
  const detailId = useId();
  const { golf, lead, small, scale } = context;
  const vips = context.vipsOf(player);
  const bar = barOf(player, lead, scale);
  const fill =
    "absolute bottom-0 left-0 h-full rounded-r-[2px] transition-[width] duration-700 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none";
  return (
    <li
      data-row-id={player.key}
      data-dimmed={dimmed || undefined}
      data-picked={picked || undefined}
      className={cn(
        "relative tabular-nums",
        picked
          ? "bg-[color-mix(in_oklab,var(--foreground)_9%,var(--background))]"
          : "bg-background",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailId}
        onClick={onToggle}
        className="grid w-full grid-cols-[38px_minmax(0,1fr)_auto] items-baseline gap-x-2.5 px-4 pt-[9px] pb-2.5 text-left [--focus-offset:-2px] active:bg-foreground/5"
      >
        {golf ? (
          <span className="text-xs leading-[22px] font-[650]">
            {player.liveGolf?.position ?? <Missing />}
          </span>
        ) : (
          <PositionChip chip={positionChip(context.sport, player.position)} />
        )}
        <span className="flex min-w-0 items-center gap-[5px] text-base leading-[22px] font-[550] tracking-[-0.012em] whitespace-nowrap">
          <span
            data-row-name
            className={cn("truncate", dimmed && "text-muted-foreground")}
          >
            {player.name}
          </span>
          <FuzzyMatchMark match={player.liveGolf?.fuzzyMatch} />
          <HeatIcon icon={player.valueIcon} />
        </span>
        <Lead player={player} lead={lead} fill={bar.fill} />
        <span className="col-span-2 col-start-2 mt-[3px] flex items-start text-[13px] leading-[18px] text-muted-foreground">
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span className="flex items-center gap-1.5">
              <StatusDot status={player.gameStatus} />
              <span data-row-line>
                {playerLine(player, {
                  golf: golf !== null,
                  showdown: context.showdown,
                })}
              </span>
            </span>
            <Riders vips={vips} />
          </span>
          {small.map((figure, index) => (
            <Small
              key={figure}
              player={player}
              figure={figure}
              golf={golf !== null}
              className={cn(SMALL_WIDTHS[index], figure === "cpt" && CPT_WIDTH)}
            />
          ))}
        </span>
      </button>
      <div
        id={detailId}
        className={cn(
          "grid transition-[grid-template-rows,visibility] duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
        style={{ visibility: open ? "visible" : "hidden" }}
      >
        <div className="min-h-0 overflow-hidden">
          <Opened player={player} context={context} vips={vips} />
        </div>
      </div>
      <span
        aria-hidden="true"
        className="absolute right-4 bottom-0 left-16 h-[3px]"
      >
        <span className="absolute inset-x-0 bottom-0 h-px bg-border" />
        {bar.projection === null ? null : (
          <span
            data-bar="projection"
            className={cn(fill, "bg-foreground/[0.13]")}
            style={{ width: `${bar.projection * 100}%` }}
          />
        )}
        <span
          data-bar={lead}
          data-unheld={unheld || undefined}
          className={cn(
            fill,
            unheld
              ? "bg-[color-mix(in_oklab,var(--foreground)_62%,var(--background))]"
              : lead === "own"
                ? "bg-cash-line"
                : "bg-foreground",
          )}
          style={{ width: `${bar.fill * 100}%` }}
        />
      </span>
    </li>
  );
}
