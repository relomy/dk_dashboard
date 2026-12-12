import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { DASH, formatPct, formatPoints, formatToPar } from "../../lib/format";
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
import { visibleValue } from "../../lib/livePresentation";
import BehindBadge from "./BehindBadge";
import ProjectedCutCard from "./ProjectedCutCard";
import {
  FuzzyMatchMark,
  GameStatusDot,
  OwnCell,
  SortArrow,
  TeamChip,
  ValueIconMark,
  ValuePill,
  VipAvatars,
  type AvatarVip,
} from "./atoms";
import PhoneList from "./PlayersPhoneList";
import {
  formatSalary,
  GAME_STATUS_LABEL,
  type RowsProps,
} from "./presentation";
import TotalOwnershipBar from "./TotalOwnershipBar";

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
  const [sort, setSort] = useState<PoolSort>({ key: "own", dir: "desc" });
  const [filter, setFilter] = useState<PoolFilter>("all");
  const [search, setSearch] = useState("");

  const rows = useMemo(
    () => queryPool(model.pool, { search, filter, sort }),
    [model.pool, search, filter, sort],
  );

  const toggleSort = (key: PoolSortKey) =>
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: defaultSortDir(key) },
    );

  const vipsOf = (player: LivePoolPlayer): AvatarVip[] =>
    player.vipIndexes.map((index) => ({
      key: model.vips[index].key,
      name: model.vips[index].name,
      index,
    }));
  const avatarHref = (vip: AvatarVip) => vipHref(vip.key);

  return (
    <div>
      <TotalOwnershipBar total={model.totalOwnership} />
      {model.liveGolf?.projectedCut ? (
        <ProjectedCutCard cut={model.liveGolf.projectedCut} />
      ) : null}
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
      ) : isPhone ? (
        <PhoneList
          golf={model.liveGolf}
          rows={rows}
          sort={sort}
          onSort={toggleSort}
          vipsOf={vipsOf}
          avatarHref={avatarHref}
        />
      ) : (
        <PlayersTable
          golf={model.liveGolf}
          rows={rows}
          sort={sort}
          onSort={toggleSort}
          vipsOf={vipsOf}
          avatarHref={avatarHref}
        />
      )}
    </div>
  );
}

/** How current and how complete the table's Live golf is. */
function LiveGolfNotes({ golf }: { golf: LiveGolfSummary }) {
  return (
    <>
      {golf.behindMinutes === null ? null : (
        <BehindBadge minutes={golf.behindMinutes} />
      )}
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
  golf,
  rows,
  sort,
  onSort,
  vipsOf,
  avatarHref,
}: RowsProps & { golf: LiveGolfSummary | null }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table aria-label="Players" className="w-full text-sm">
        <thead className="bg-card text-[11px] tracking-wider text-muted-foreground uppercase">
          <tr>
            <th className="px-3 py-2 text-left font-semibold">Pos</th>
            <SortHeader
              label="Player"
              sortKey="name"
              sort={sort}
              onSort={onSort}
              align="left"
            />
            {golf ? <GolfHeaders cutInPlay={golf.cutInPlay} /> : null}
            <th className="px-3 py-2 text-left font-semibold whitespace-nowrap">
              Game
            </th>
            <SortHeader
              label="Salary"
              sortKey="salary"
              sort={sort}
              onSort={onSort}
              className="hidden lg:table-cell"
            />
            <SortHeader label="Own" sortKey="own" sort={sort} onSort={onSort} />
            <SortHeader
              label="Pts"
              sortKey="points"
              sort={sort}
              onSort={onSort}
            />
            <SortHeader
              label="Value"
              sortKey="value"
              sort={sort}
              onSort={onSort}
            />
            <th className="px-3 py-2 text-left font-semibold">VIPs</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((player) => (
            <tr
              key={player.key}
              className="border-t border-border/50 hover:bg-card/60"
            >
              <td className="px-3 py-1.5 font-mono text-[11px] text-muted-foreground">
                {golf ? (player.standing?.position ?? DASH) : player.position}
              </td>
              <td className="px-3 py-1.5">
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
                  <FuzzyMatchMark match={player.standing?.fuzzyMatch} />
                  <ValueIconMark icon={player.valueIcon} />
                </div>
              </td>
              {golf ? (
                <GolfCells
                  standing={player.standing}
                  cutInPlay={golf.cutInPlay}
                />
              ) : null}
              <td
                className="px-3 py-1.5 text-xs whitespace-nowrap text-muted-foreground"
                title={player.matchup}
              >
                {player.gameStatus ? (
                  <span className="flex items-center gap-1.5">
                    <GameStatusDot status={player.gameStatus} />
                    <span className="sr-only lg:not-sr-only">
                      {GAME_STATUS_LABEL[player.gameStatus]}
                    </span>
                  </span>
                ) : (
                  DASH
                )}
              </td>
              <td className="hidden px-3 py-1.5 text-right font-mono text-xs text-muted-foreground tabular-nums lg:table-cell">
                {formatSalary(player.salary)}
              </td>
              <td className="px-1 py-1">
                <OwnCell own={player.ownershipPct} />
              </td>
              <td className="px-3 py-1.5 text-right font-mono font-semibold tabular-nums">
                {formatPoints(player.points)}
              </td>
              <td className="px-3 py-1.5 text-right">
                <ValuePill value={visibleValue(player)} />
              </td>
              <td className="px-3 py-1.5">
                <VipAvatars vips={vipsOf(player)} hrefFor={avatarHref} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GolfHeaders({ cutInPlay }: { cutInPlay: boolean }) {
  return (
    <>
      <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">
        To Par
      </th>
      <th className="px-3 py-2 text-right font-semibold">Thru</th>
      {cutInPlay ? (
        <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">
          Cut %
        </th>
      ) : null}
      <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">
        Win %
      </th>
      <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">
        Top-10 %
      </th>
    </>
  );
}

function GolfCells({
  standing,
  cutInPlay,
}: {
  standing: LivePoolPlayer["standing"];
  cutInPlay: boolean;
}) {
  return (
    <>
      <td className="px-3 py-1.5 text-right font-mono text-xs tabular-nums">
        {formatToPar(standing?.scoreToPar ?? null)}
      </td>
      <td className="px-3 py-1.5 text-right font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">
        {standing?.thru ?? standing?.teeTime ?? DASH}
      </td>
      {cutInPlay ? <ChanceCell pct={standing?.makeCutPct ?? null} /> : null}
      <ChanceCell pct={standing?.winPct ?? null} />
      <ChanceCell pct={standing?.top10Pct ?? null} />
    </>
  );
}

function ChanceCell({ pct }: { pct: number | null }) {
  return (
    <td className="px-3 py-1.5 text-right font-mono text-xs tabular-nums">
      {formatPct(pct)}
    </td>
  );
}

export default PlayersView;
