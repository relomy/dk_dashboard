import { Fragment, useId, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { formatPointsShort } from "../../lib/format";
import type { PoolSort, PoolSortKey } from "../../lib/livePlayersQuery";
import { visibleValue } from "../../lib/livePresentation";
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
import type { RowsProps } from "./playersLayout";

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
  layout,
  rows,
  sort,
  onSort,
  vipsOf,
  avatarHref,
}: RowsProps) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const detailsId = useId();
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
              aria-controls={isOpen ? detailsId : undefined}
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
                  <FuzzyMatchMark match={player.liveGolf?.fuzzyMatch} />
                  <ValueIconMark icon={player.valueIcon} className="text-xs" />
                </span>
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <GameStatusDot status={player.gameStatus} />
                  {layout.phoneLine(player)}
                  <VipAvatars vips={vips} hrefFor={avatarHref} small />
                </span>
              </span>
              <OwnCell own={player.ownershipPct} />
              <span className="text-right font-mono text-sm font-semibold tabular-nums">
                {formatPointsShort(player.points)}
              </span>
              <span className="text-right">
                <ValuePill value={visibleValue(player)} />
              </span>
            </button>
            {isOpen ? (
              <div
                id={detailsId}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-card/60 px-3 py-2 text-xs text-muted-foreground"
              >
                {layout.phoneDetails.map((detail, index) => (
                  <Fragment key={index}>{detail(player)}</Fragment>
                ))}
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
