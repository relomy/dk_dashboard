import { useMemo, useState } from "react";
import {
  playsIn,
  type LiveGame,
  type LiveModel,
  type LivePoolPlayer,
} from "../../lib/liveModel";
import {
  defaultSortDir,
  queryPool,
  type PoolFilter,
  type PoolSort,
  type PoolSortKey,
} from "../../lib/livePlayersQuery";
import { filtersFor, sortsFor } from "../../lib/playerList";
import CutPanel from "./CutPanel";
import NoPlayers from "./NoPlayers";
import OwnershipPanel from "./OwnershipPanel";
import type { AvatarVip } from "./atoms";
import PhoneList from "./PlayersPhoneList";
import PlayersTable from "./PlayersTable";

/** From tablets up the panel hangs from the top bar. */
const PANEL_EDGE = "md:rounded-t-none";

interface PlayersViewProps {
  model: LiveModel;
  isPhone: boolean;
  /** The chosen game, whose players alone are listed; null for all of them. */
  game: LiveGame | null;
  /** The `search` of a link that opens a VIP. */
  vipHref: (vipKey: string) => string;
}

/** The player pool under its ownership panel: a list on phones, a table from tablets up. */
function PlayersView({ model, isPhone, game, vipHref }: PlayersViewProps) {
  // Null until the user sorts, so the default can follow the contest.
  const [chosen, setChosen] = useState<PoolSort | null>(null);
  const [filter, setFilter] = useState<PoolFilter>("all");
  const [search, setSearch] = useState("");
  // Choosing or clearing a game starts from every player.
  const gameId = game?.id ?? null;
  const [filteredFor, setFilteredFor] = useState(gameId);
  if (gameId !== filteredFor) {
    setFilteredFor(gameId);
    setFilter("all");
  }

  // Sorts and filters that mean nothing are hidden; a hidden choice falls back to the default.
  const { state } = model.contest;
  const sort = useMemo<PoolSort>(() => {
    const sorts = sortsFor(state);
    if (chosen && sorts.includes(chosen.key)) return chosen;
    const key = sorts[0] ?? "own";
    return { key, dir: defaultSortDir(key) };
  }, [chosen, state]);
  if (!filtersFor(model.pool, state).includes(filter)) {
    setFilter("all");
  }

  const rows = useMemo(() => {
    const queried = queryPool(model.pool, { search, filter, sort });
    return game
      ? queried.filter((player) => playsIn(player.team, game))
      : queried;
  }, [model.pool, search, filter, sort, game]);
  const unrevealed =
    game && !model.pool.some((player) => playsIn(player.team, game))
      ? game
      : null;

  const toggleSort = (key: PoolSortKey) =>
    setChosen(
      sort.key === key
        ? { key, dir: sort.dir === "asc" ? "desc" : "asc" }
        : { key, dir: defaultSortDir(key) },
    );

  // What the panel keeps bright; null when no game, filter or search is on.
  const lit = useMemo(
    () =>
      !game && filter === "all" && !search.trim()
        ? null
        : new Set(rows.map((player) => player.key)),
    [rows, game, filter, search],
  );

  const vipsOf = (player: LivePoolPlayer): AvatarVip[] =>
    player.vipIndexes.map((index) => ({
      key: model.vips[index].key,
      name: model.vips[index].name,
      index,
    }));
  const avatarHref = (vip: AvatarVip) => vipHref(vip.key);

  const listProps = {
    model,
    rows,
    sort,
    onSort: toggleSort,
    filter,
    onFilter: setFilter,
    search,
    onSearch: setSearch,
    vipsOf,
    avatarHref,
    unrevealed,
  };

  return (
    <div>
      {model.liveGolf?.projectedCut ? (
        <CutPanel
          cut={model.liveGolf.projectedCut}
          pool={model.pool}
          isPhone={isPhone}
          lit={lit}
          className={PANEL_EDGE}
        />
      ) : (
        <OwnershipPanel model={model} lit={lit} className={PANEL_EDGE} />
      )}
      <h2 className="sr-only">Players</h2>
      {model.pool.length === 0 ? (
        <p className="text-sm text-muted-foreground md:px-7 md:pt-4">
          {unrevealed ? (
            <NoPlayers search="" unrevealed={unrevealed} />
          ) : (
            "No players in the pool yet."
          )}
        </p>
      ) : isPhone ? (
        <PhoneList {...listProps} />
      ) : (
        <PlayersTable {...listProps} />
      )}
    </div>
  );
}

export default PlayersView;
