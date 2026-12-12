import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { DASH, formatPct, formatPoints } from "../../lib/format";
import type { LiveGolfStanding, LiveGolfSummary } from "../../lib/liveModel";
import type { PoolSort, PoolSortKey } from "../../lib/livePlayersQuery";
import { standingLabel, visibleValue } from "../../lib/livePresentation";
import {
  FuzzyMatchMark,
  GameStatusDot,
  OwnCell,
  SortArrow,
  ValueIconMark,
  ValuePill,
  VipAvatars,
  type AvatarVip,
} from "./atoms";
import {
  formatSalary,
  GAME_STATUS_LABEL,
  type RowsProps,
} from "./presentation";

const PHONE_GRID = "grid grid-cols-[1fr_4rem_3.25rem_3rem] gap-2";

function PhoneSortButton({
  label,
  sortKey,
  sort,
  onSort,
  align = "right",
}: {
  label: string;
  sortKey: PoolSortKey;
  sort: PoolSort;
  onSort: (key: PoolSortKey) => void;
  align?: "left" | "right";
}) {
  const active = sort.key === sortKey;
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={cn(
        "uppercase",
        align === "right" ? "text-right" : "text-left",
        active && "text-foreground",
      )}
    >
      {label}
      <SortArrow active={active} dir={sort.dir} />
    </button>
  );
}

function PhoneList({
  golf,
  rows,
  sort,
  onSort,
  vipsOf,
  avatarHref,
}: RowsProps & { golf: LiveGolfSummary | null }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  return (
    <ul
      aria-label="Players"
      className="divide-y divide-border/50 overflow-hidden rounded-lg border"
    >
      <li
        className={cn(
          PHONE_GRID,
          "bg-card px-3 py-1.5 text-[10px] tracking-wider text-muted-foreground uppercase",
        )}
      >
        <PhoneSortButton
          label="Player"
          sortKey="name"
          sort={sort}
          onSort={onSort}
          align="left"
        />
        <PhoneSortButton
          label="Own"
          sortKey="own"
          sort={sort}
          onSort={onSort}
        />
        <PhoneSortButton
          label="Pts"
          sortKey="points"
          sort={sort}
          onSort={onSort}
        />
        <PhoneSortButton
          label="Val"
          sortKey="value"
          sort={sort}
          onSort={onSort}
        />
      </li>
      {rows.map((player) => {
        const isOpen = expanded === player.key;
        const vips = vipsOf(player);
        return (
          <li key={player.key}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setExpanded(isOpen ? null : player.key)}
              className={cn(
                PHONE_GRID,
                "w-full items-center px-3 py-2 text-left [--focus-offset:-2px]",
              )}
            >
              <span className="min-w-0">
                <span
                  className={cn(
                    "flex min-w-0 items-center gap-1 text-sm",
                    player.gameStatus === "final" && "text-muted-foreground",
                  )}
                >
                  <span className="truncate">{player.name}</span>
                  <FuzzyMatchMark match={player.standing?.fuzzyMatch} />
                  <ValueIconMark icon={player.valueIcon} className="text-xs" />
                </span>
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <GameStatusDot status={player.gameStatus} />
                  {golf ? (
                    <span>
                      {standingLabel(player.standing, { toPar: true }) ?? DASH}
                    </span>
                  ) : (
                    <>
                      {player.position} · {player.team}
                    </>
                  )}
                  <VipAvatars vips={vips} hrefFor={avatarHref} small />
                </span>
              </span>
              <OwnCell own={player.ownershipPct} />
              <span className="text-right font-mono text-sm font-semibold tabular-nums">
                {formatPoints(player.points)}
              </span>
              <span className="text-right">
                <ValuePill value={visibleValue(player)} />
              </span>
            </button>
            {isOpen ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-card/60 px-3 py-2 text-xs text-muted-foreground">
                <span>{formatSalary(player.salary)}</span>
                <span>{player.matchup}</span>
                {golf && player.standing ? (
                  <Chances
                    standing={player.standing}
                    cutInPlay={golf.cutInPlay}
                  />
                ) : null}
                {player.standing?.fuzzyMatch?.dgName ? (
                  // A touch screen shows no tooltip, so the opened row spells the name out.
                  <span>DataGolf: {player.standing.fuzzyMatch.dgName}</span>
                ) : null}
                {player.gameStatus &&
                GAME_STATUS_LABEL[player.gameStatus].toLowerCase() !==
                  player.matchup.toLowerCase() ? (
                  <span>{GAME_STATUS_LABEL[player.gameStatus]}</span>
                ) : null}
                {vips.length ? (
                  <VipLinks vips={vips} avatarHref={avatarHref} />
                ) : (
                  <span>No VIPs</span>
                )}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** A golfer's chances on one line, the phone list's Cut %, Win % and Top-10 %. */
function Chances({
  standing,
  cutInPlay,
}: {
  standing: LiveGolfStanding;
  cutInPlay: boolean;
}) {
  const chances = [
    ...(cutInPlay ? [`Cut ${formatPct(standing.makeCutPct)}`] : []),
    `Win ${formatPct(standing.winPct)}`,
    `Top-10 ${formatPct(standing.top10Pct)}`,
  ];
  return <span>{chances.join(" · ")}</span>;
}

function VipLinks({
  vips,
  avatarHref,
}: {
  vips: AvatarVip[];
  avatarHref: (vip: AvatarVip) => string;
}): ReactNode {
  return (
    <span className="flex flex-wrap gap-1.5">
      On:
      {vips.map((vip) => (
        <Link
          key={vip.key}
          to={{ search: avatarHref(vip) }}
          className="text-foreground underline underline-offset-2"
        >
          {vip.name}
        </Link>
      ))}
    </span>
  );
}

export default PhoneList;
