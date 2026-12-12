import { Fragment, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import type { PoolSort, PoolSortKey } from "../../lib/livePlayersQuery";
import { GameStatusDot, SortArrow, VipAvatars, type AvatarVip } from "./atoms";
import type { PlayerColumn } from "./playersColumns";
import type { RowsProps } from "./presentation";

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
  columns,
  rows,
  sort,
  onSort,
  vipsOf,
  avatarHref,
}: RowsProps) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const gridColumns = columns.filter((column) => column.phone === "grid");
  const lineColumns = columns.filter((column) => column.phone === "line");
  const openColumns = columns
    .filter((column) => column.phone === "open")
    .sort((a, b) => (a.phoneOrder ?? 0) - (b.phoneOrder ?? 0));
  const [nameColumn, ...valueColumns] = gridColumns;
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
        {gridColumns.map((column) =>
          column.sortKey ? (
            <PhoneSortButton
              key={column.key}
              label={column.phoneLabel ?? column.header}
              sortKey={column.sortKey}
              sort={sort}
              onSort={onSort}
              align={column === nameColumn ? "left" : "right"}
            />
          ) : (
            <span key={column.key}>{column.phoneLabel ?? column.header}</span>
          ),
        )}
      </li>
      {rows.map((player) => {
        const isOpen = expanded === player.key;
        const vips = vipsOf(player);
        const context = { vipsOf, avatarHref };
        const phoneCell = (column: PlayerColumn) => {
          const render = column.phoneRender ?? column.render;
          return (
            <Fragment key={column.key}>{render(player, context)}</Fragment>
          );
        };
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
                {phoneCell(nameColumn)}
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <GameStatusDot status={player.gameStatus} />
                  {lineColumns.map(phoneCell)}
                  <VipAvatars vips={vips} hrefFor={avatarHref} small />
                </span>
              </span>
              {valueColumns.map(phoneCell)}
            </button>
            {isOpen ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-card/60 px-3 py-2 text-xs text-muted-foreground">
                {openColumns.map(phoneCell)}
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
