import { cn } from "@/lib/utils";
import type { LiveModel, LivePoolPlayer } from "../../lib/liveModel";
import {
  queryPool,
  type PoolFilter,
  type PoolSort,
  type PoolSortKey,
} from "../../lib/livePlayersQuery";
import {
  filtersFor,
  isDimmed,
  leadFigure,
  sortsFor,
} from "../../lib/playerList";
import { SortArrow, type AvatarVip } from "./atoms";
import BehindBadge from "./BehindBadge";
import type { ColumnContext, PlayerColumn } from "./playerColumns";
import { FilterButtons } from "./PlayersPhoneControls";
import { playersColumns } from "./playersLayout";

/** Cells pad 9px, golf's 6px, and the outer two line up with the panel's text. */
const cellPadding = (golf: boolean) =>
  cn(
    golf ? "px-1.5" : "px-[9px]",
    "first:pl-3 last:pr-3 @min-[620px]:first:pl-7 @min-[620px]:last:pr-7",
  );

interface PlayersTableProps {
  model: LiveModel;
  rows: LivePoolPlayer[];
  sort: PoolSort;
  onSort: (key: PoolSortKey) => void;
  filter: PoolFilter;
  onFilter: (filter: PoolFilter) => void;
  search: string;
  onSearch: (search: string) => void;
  vipsOf: ColumnContext["vipsOf"];
  avatarHref: (vip: AvatarVip) => string;
}

/** The desktop's Players: filters and search over an unboxed table of one-line rows. */
function PlayersTable({
  model,
  rows,
  sort,
  onSort,
  filter,
  onFilter,
  search,
  onSearch,
  vipsOf,
  avatarHref,
}: PlayersTableProps) {
  const { pool, liveGolf: golf, sport } = model;
  const { state } = model.contest;
  const context: ColumnContext = {
    sport,
    golf: golf !== null,
    contestState: state,
    lead: leadFigure(sort.key),
    mostPoints: Math.max(0, ...pool.map((player) => player.points ?? 0)),
    vipsOf,
    avatarHref,
  };
  const columns = playersColumns(golf);
  const sorts = sortsFor(state);
  // The sorted column never gives way.
  const shows = (column: PlayerColumn) =>
    column.sortKey === sort.key ? undefined : column.shows;
  // The cut card above already says how far behind the golf is.
  const behind =
    golf && golf.projectedCut?.behindMinutes == null
      ? golf.behindMinutes
      : null;

  return (
    <div className="@container tabular-nums">
      <div className="flex min-h-[66px] items-center gap-4 px-3 pt-3.5 pb-2 @min-[620px]:px-7">
        {/* The search field narrows before the filters have to scroll. */}
        <div className="flex shrink-0">
          <FilterButtons
            filters={filtersFor(pool, state).map((key) => ({
              key,
              count: queryPool(pool, { search: "", filter: key, sort }).length,
            }))}
            filter={filter}
            onFilter={onFilter}
          />
        </div>
        <BehindBadge minutes={behind} />
        <input
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Player or team"
          aria-label="Search player or team"
          className="ml-auto h-10 w-60 min-w-0 shrink rounded-[10px] border border-foreground/[0.13] bg-transparent px-3 text-base placeholder:text-muted-foreground"
        />
      </div>

      <table aria-label="Players" className="w-full text-sm">
        <thead className="text-[13px] text-muted-foreground">
          <tr>
            {columns.map((column) => {
              const sortKey =
                column.sortKey && sorts.includes(column.sortKey)
                  ? column.sortKey
                  : null;
              const active = sortKey !== null && sort.key === sortKey;
              const label = column.quietHeader ? (
                <span className="sr-only">{column.header}</span>
              ) : (
                column.header
              );
              return (
                <th
                  key={column.key}
                  aria-sort={
                    active
                      ? sort.dir === "asc"
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                  className={cn(
                    "h-10 border-b font-normal whitespace-nowrap",
                    cellPadding(golf !== null),
                    column.align === "right" ? "text-right" : "text-left",
                    shows(column),
                  )}
                >
                  {sortKey === null ? (
                    label
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSort(sortKey)}
                      className={cn(
                        "h-9 min-w-9 [text-align:inherit] [--focus-offset:-2px]",
                        active && "font-semibold text-foreground",
                      )}
                    >
                      {label}
                      <SortArrow active={active} dir={sort.dir} />
                    </button>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((player) => {
            const dimmed = isDimmed(player, pool);
            return (
              <tr
                key={player.key}
                data-dimmed={dimmed || undefined}
                className={cn(
                  "hover:bg-foreground/[0.03]",
                  dimmed && "[&_[data-row-name]]:text-muted-foreground",
                )}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      "h-[46px] border-b whitespace-nowrap",
                      cellPadding(golf !== null),
                      column.align === "right" ? "text-right" : "text-left",
                      column.cellClass,
                      shows(column),
                    )}
                  >
                    {column.render(player, context)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>

      {rows.length === 0 ? (
        <p className="px-3 py-3.5 text-sm text-muted-foreground @min-[620px]:px-7">
          No players match
          {search.trim() ? (
            <>
              {" "}
              <b className="font-semibold text-foreground">{search.trim()}</b>
            </>
          ) : null}
          .
        </p>
      ) : null}
      {golf?.unmatched ? (
        <p className="px-3 py-3.5 text-[13px] text-muted-foreground @min-[620px]:px-7">
          {golf.unmatched} {golf.unmatched === 1 ? "golfer" : "golfers"} without
          live golf
        </p>
      ) : null}
    </div>
  );
}

export default PlayersTable;
