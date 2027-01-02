import { useState } from "react";
import type { LiveGame, LiveModel, LivePoolPlayer } from "../../lib/liveModel";
import {
  queryPool,
  type PoolFilter,
  type PoolSort,
  type PoolSortKey,
} from "../../lib/livePlayersQuery";
import {
  barScale,
  filtersFor,
  isDimmed,
  leadFigure,
  showsCaptainOwnership,
  smallFigures,
  sortsFor,
} from "../../lib/playerList";
import BehindBadge from "./BehindBadge";
import NoPlayers from "./NoPlayers";
import { LINEUP_COLUMN } from "./presentation";
import { FilterBar, SortBar } from "./PlayersPhoneControls";
import { PlayerRow, type RowContext } from "./PlayersPhoneRow";

interface PhoneListProps {
  model: LiveModel;
  rows: LivePoolPlayer[];
  sort: PoolSort;
  onSort: (key: PoolSortKey) => void;
  filter: PoolFilter;
  onFilter: (filter: PoolFilter) => void;
  search: string;
  onSearch: (search: string) => void;
  vipsOf: RowContext["vipsOf"];
  avatarHref: RowContext["avatarHref"];
  unrevealed: LiveGame | null;
  /** The strip above holds the groups and counts, so the row under it keeps only "Still to play". */
  stripped: boolean;
  /** "Still to play" and its number beside the strip; null when it is not offered. */
  stillToPlay: number | null;
  picked: string | null;
}

/** The phone's Players: filters, sorts and unboxed rows led by the number sorted by. */
function PhoneList({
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
  unrevealed,
  stripped,
  stillToPlay,
  picked,
}: PhoneListProps) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const { pool, liveGolf: golf, sport } = model;
  const { state } = model.contest;
  const lead = leadFigure(sort.key);
  const countOf = (key: PoolFilter) =>
    queryPool(pool, { search: "", filter: key, sort }).length;
  const filters = stripped
    ? stillToPlay === null
      ? []
      : [{ key: "still-to-play" as const, count: stillToPlay }]
    : filtersFor(pool, state).map((key) => ({ key, count: countOf(key) }));
  const context: RowContext = {
    sport,
    golf,
    showdown: /showdown$/i.test(sport),
    lead,
    small: smallFigures(lead, state, showsCaptainOwnership(pool, state)),
    scale: barScale(pool, lead),
    vipsOf,
    avatarHref,
  };
  const toggle = (key: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  // The cut panel above already says how far behind the golf is.
  const behind =
    golf && golf.projectedCut?.behindMinutes == null
      ? golf.behindMinutes
      : null;

  return (
    <div className={LINEUP_COLUMN}>
      <FilterBar
        filters={filters}
        filter={filter}
        onFilter={(next) =>
          onFilter(stripped && next === filter ? "all" : next)
        }
        search={search}
        onSearch={onSearch}
        note={<BehindBadge minutes={behind} />}
        listed={stripped ? rows.length : null}
      />
      <SortBar
        sorts={sortsFor(state)}
        sort={sort}
        onSort={onSort}
        small={context.small}
      />
      {rows.length === 0 ? (
        <p className="px-4 py-3.5 text-sm text-muted-foreground">
          <NoPlayers search={search} unrevealed={unrevealed} />
        </p>
      ) : (
        <ul aria-label="Players">
          {rows.map((player) => (
            <PlayerRow
              key={player.key}
              player={player}
              context={context}
              dimmed={isDimmed(player, pool)}
              open={open.has(player.key)}
              picked={player.key === picked}
              unheld={
                model.vips.some((vip) => vip.players.length > 0) &&
                state !== "upcoming" &&
                player.vipIndexes.length === 0
              }
              onToggle={() => toggle(player.key)}
            />
          ))}
        </ul>
      )}
      {golf?.unmatched ? (
        <p className="px-4 py-3.5 text-[13px] text-muted-foreground">
          {golf.unmatched} {golf.unmatched === 1 ? "golfer" : "golfers"} without
          live golf
        </p>
      ) : null}
    </div>
  );
}

export default PhoneList;
