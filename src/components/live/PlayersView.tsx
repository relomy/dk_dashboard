import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import type { LiveModel, LivePoolPlayer } from "../../lib/liveModel";
import {
  defaultSortDir,
  queryPool,
  type PoolFilter,
  type PoolSort,
  type PoolSortKey,
} from "../../lib/livePlayersQuery";
import { filtersFor, sortsFor } from "../../lib/playerList";
import OwnershipPanel from "./OwnershipPanel";
import ProjectedCutCard from "./ProjectedCutCard";
import type { AvatarVip } from "./atoms";
import PhoneList from "./PlayersPhoneList";
import PlayersTable from "./PlayersTable";

interface PlayersViewProps {
  model: LiveModel;
  isPhone: boolean;
  /** The `search` of a link that opens a VIP. */
  vipHref: (vipKey: string) => string;
}

/** The player pool under its ownership panel: a list on phones, a table from tablets up. */
function PlayersView({ model, isPhone, vipHref }: PlayersViewProps) {
  // Null until the user sorts, so the default can follow the contest.
  const [chosen, setChosen] = useState<PoolSort | null>(null);
  const [filter, setFilter] = useState<PoolFilter>("all");
  const [search, setSearch] = useState("");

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
  };

  return (
    <div>
      <OwnershipPanel
        model={model}
        lit={lit}
        // The cut card needs air on a phone; the phone list brings its own. From tablets up the
        // panel hangs from the top bar.
        className={cn(
          model.liveGolf?.projectedCut && "mb-3",
          "md:mb-0 md:rounded-t-none",
        )}
      />
      {model.liveGolf?.projectedCut ? (
        <div className="md:px-7 md:pt-4 md:[&>section]:mb-0">
          <ProjectedCutCard cut={model.liveGolf.projectedCut} />
        </div>
      ) : null}
      <h2 className="sr-only">Players</h2>
      {model.pool.length === 0 ? (
        <p className="text-sm text-muted-foreground md:px-7 md:pt-4">
          No players in the pool yet.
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
