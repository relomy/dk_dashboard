import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type {
  LiveGolfSummary,
  LiveModel,
  LivePoolPlayer,
} from "../../lib/liveModel";
import {
  defaultSortDir,
  queryPool,
  type PoolFilter,
  type PoolSort,
  type PoolSortKey,
} from "../../lib/livePlayersQuery";
import { filtersFor, sortsFor } from "../../lib/playerList";
import BehindBadge from "./BehindBadge";
import OwnershipPanel from "./OwnershipPanel";
import ProjectedCutCard from "./ProjectedCutCard";
import { SortArrow, type AvatarVip } from "./atoms";
import PhoneList from "./PlayersPhoneList";
import { playersLayout, type RowsProps } from "./playersLayout";

const FILTERS: Array<[PoolFilter, string]> = [
  ["all", "All"],
  ["still-to-play", "Still to play"],
  ["on-a-vip", "On a VIP"],
];

interface PlayersViewProps {
  model: LiveModel;
  isPhone: boolean;
  /** The `search` of a link that opens a VIP. */
  vipHref: (vipKey: string) => string;
}

/** The player ownership table (the group's sheet), with VIP avatars, sorting, filters and search. */
function PlayersView({ model, isPhone, vipHref }: PlayersViewProps) {
  // Null until the user sorts, so the default can follow the screen and the contest.
  const [chosen, setChosen] = useState<PoolSort | null>(null);
  const [filter, setFilter] = useState<PoolFilter>("all");
  const [search, setSearch] = useState("");

  // The phone hides sorts and filters that mean nothing; a hidden choice falls back to the default.
  const { state } = model.contest;
  const sort = useMemo<PoolSort>(() => {
    const sorts = isPhone ? sortsFor(state) : null;
    if (chosen && (!sorts || sorts.includes(chosen.key))) return chosen;
    const key = sorts?.[0] ?? "own";
    return { key, dir: defaultSortDir(key) };
  }, [chosen, isPhone, state]);
  if (isPhone && !filtersFor(model.pool, state).includes(filter)) {
    setFilter("all");
  }

  const rows = useMemo(
    () => queryPool(model.pool, { search, filter, sort }),
    [model.pool, search, filter, sort],
  );

  const toggleSort = (key: PoolSortKey) =>
    setChosen(
      sort.key === key
        ? { key, dir: sort.dir === "asc" ? "desc" : "asc" }
        : { key, dir: defaultSortDir(key) },
    );

  // What the panel keeps bright; null when no filter or search is on.
  const lit = useMemo(
    () =>
      filter === "all" && !search.trim()
        ? null
        : new Set(rows.map((player) => player.key)),
    [rows, filter, search],
  );

  const layout = useMemo(() => playersLayout(model.liveGolf), [model.liveGolf]);

  const vipsOf = (player: LivePoolPlayer): AvatarVip[] =>
    player.vipIndexes.map((index) => ({
      key: model.vips[index].key,
      name: model.vips[index].name,
      index,
    }));
  const avatarHref = (vip: AvatarVip) => vipHref(vip.key);

  return (
    <div>
      <OwnershipPanel
        model={model}
        lit={lit}
        // The cut card needs air on a phone; the phone list brings its own.
        className={cn(model.liveGolf?.projectedCut && "mb-3", "md:mb-4")}
      />
      {model.liveGolf?.projectedCut ? (
        <ProjectedCutCard cut={model.liveGolf.projectedCut} />
      ) : null}
      {isPhone ? (
        <>
          <h2 className="sr-only">Players</h2>
          {model.pool.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No players in the pool yet.
            </p>
          ) : (
            <PhoneList
              model={model}
              rows={rows}
              sort={sort}
              onSort={toggleSort}
              filter={filter}
              onFilter={setFilter}
              search={search}
              onSearch={setSearch}
              vipsOf={vipsOf}
              avatarHref={avatarHref}
            />
          )}
        </>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="mr-auto flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="text-lg font-bold md:text-xl">Players</h2>
              {model.liveGolf ? <LiveGolfNotes golf={model.liveGolf} /> : null}
            </div>
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search player or team"
              aria-label="Search player or team"
              className="h-8 w-full bg-card sm:w-56"
            />
            <div
              role="group"
              aria-label="Filter players"
              className="flex rounded-md bg-card p-0.5 text-xs ring-1 ring-border"
            >
              {FILTERS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                  className={cn(
                    "rounded px-2.5 py-1",
                    filter === key
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {model.pool.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No players in the pool yet.
            </p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No players match.</p>
          ) : (
            <PlayersTable
              layout={layout}
              rows={rows}
              sort={sort}
              onSort={toggleSort}
              vipsOf={vipsOf}
              avatarHref={avatarHref}
            />
          )}
        </>
      )}
    </div>
  );
}

/** How current and how complete the table's Live golf is. */
function LiveGolfNotes({ golf }: { golf: LiveGolfSummary }) {
  return (
    <>
      <BehindBadge minutes={golf.behindMinutes} />
      {golf.unmatched ? (
        <p className="text-xs text-muted-foreground">
          {golf.unmatched} {golf.unmatched === 1 ? "golfer" : "golfers"} without
          live golf
        </p>
      ) : null}
    </>
  );
}

function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
  align = "right",
  className,
}: {
  label: string;
  sortKey: PoolSortKey;
  sort: PoolSort;
  onSort: (key: PoolSortKey) => void;
  align?: "left" | "right";
  className?: string;
}) {
  const active = sort.key === sortKey;
  return (
    <th
      aria-sort={
        active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined
      }
      className={cn(
        "px-3 py-2 font-semibold whitespace-nowrap",
        align === "right" ? "text-right" : "text-left",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={cn("uppercase", active && "text-foreground")}
      >
        {label}
        <SortArrow active={active} dir={sort.dir} />
      </button>
    </th>
  );
}

function PlayersTable({
  layout,
  rows,
  sort,
  onSort,
  vipsOf,
  avatarHref,
}: RowsProps) {
  const { columns } = layout;
  const context = { vipsOf, avatarHref };
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table aria-label="Players" className="w-full text-sm">
        <thead className="bg-card text-[11px] tracking-wider text-muted-foreground uppercase">
          <tr>
            {columns.map((column) =>
              column.sortKey ? (
                <SortHeader
                  key={column.key}
                  label={column.header}
                  sortKey={column.sortKey}
                  sort={sort}
                  onSort={onSort}
                  align={column.align}
                  className={column.headerClass}
                />
              ) : (
                <th
                  key={column.key}
                  className={cn(
                    "px-3 py-2 font-semibold",
                    column.align === "right" ? "text-right" : "text-left",
                    column.headerClass,
                  )}
                >
                  {column.header}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((player) => (
            <tr
              key={player.key}
              className="border-t border-border/50 hover:bg-card/60"
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={column.cellClass}
                  title={column.cellTitle?.(player)}
                >
                  {column.render(player, context)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default PlayersView;
