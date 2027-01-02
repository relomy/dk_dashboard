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
import { holdingOf, playerStrip, type Holding } from "../../lib/playerStrip";
import { anyStillToPlay, playerListing } from "../../lib/playerStripList";
import CutPanel from "./CutPanel";
import NoPlayers from "./NoPlayers";
import OwnershipPanel from "./OwnershipPanel";
import PlayerStrip from "./PlayerStrip";
import type { AvatarVip } from "./atoms";
import PhoneList from "./PlayersPhoneList";
import PlayersTable from "./PlayersTable";
import { useGlide } from "./useGlide";

/** From tablets up the panel hangs from the top bar. */
const PANEL_EDGE = "md:rounded-t-none";

interface PlayersViewProps {
  model: LiveModel;
  isPhone: boolean;
  /** The chosen game, whose players alone are listed; null for all of them. */
  game: LiveGame | null;
  /** Chooses a game; choosing the chosen one clears it. */
  onChooseGame: (id: string) => void;
  /** The `search` of a link that opens a VIP. */
  vipHref: (vipKey: string) => string;
}

/** The player pool under its ownership panel: a list on phones, a table from tablets up. */
function PlayersView({
  model,
  isPhone,
  game,
  onChooseGame,
  vipHref,
}: PlayersViewProps) {
  // Null until the user sorts, so the default can follow the contest.
  const [chosen, setChosen] = useState<PoolSort | null>(null);
  const [filter, setFilter] = useState<PoolFilter>("all");
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState<Holding | null>(null);
  // The player kept from the strip; `leftGame` is the game that keeping them cleared.
  const [pick, setPick] = useState<{ key: string; leftGame: string | null }>();
  // Choosing or clearing a game, or another sport, starts from every player.
  const gameId = game?.id ?? null;
  const [shownFor, setShownFor] = useState({ sport: model.sport, gameId });
  if (shownFor.sport !== model.sport || shownFor.gameId !== gameId) {
    setShownFor({ sport: model.sport, gameId });
    const keeping =
      shownFor.sport === model.sport &&
      gameId === null &&
      pick?.leftGame === shownFor.gameId;
    if (!keeping) {
      setFilter("all");
      setGroup(null);
      setPick(undefined);
    }
  }
  const stripView = useMemo(
    () => (isPhone ? playerStrip(model) : null),
    [model, isPhone],
  );
  const kept = stripView
    ? model.pool.find((player) => player.key === pick?.key)
    : undefined;
  // A player who leaves the pool is let go.
  if (stripView && pick && !kept) setPick(undefined);
  const picked = kept?.key ?? null;
  const inGroup = stripView?.groups.some((each) => each.holding === group)
    ? group
    : null;

  // Sorts and filters that mean nothing are hidden; a hidden choice falls back to the default.
  const { state } = model.contest;
  const sort = useMemo<PoolSort>(() => {
    const sorts = sortsFor(state);
    if (chosen && sorts.includes(chosen.key)) return chosen;
    const key = sorts[0] ?? "own";
    return { key, dir: defaultSortDir(key) };
  }, [chosen, state]);
  // A filter the list no longer offers is dropped; beside the strip, one that is on stays.
  const stale = stripView
    ? filter === "on-a-vip" ||
      (filter === "still-to-play" && !anyStillToPlay(model.pool))
    : !filtersFor(model.pool, state).includes(filter);
  if (stale && filter !== "all") setFilter("all");

  const vipCount = stripView?.vipCount ?? 0;
  const { inGame, matching, stillToPlay } = useMemo(
    () =>
      playerListing(model.pool, {
        search,
        filter,
        sort,
        game,
        group: inGroup,
        vipCount,
      }),
    [model.pool, search, filter, sort, game, inGroup, vipCount],
  );
  // The kept player leads the list, and a data refresh never takes their row away.
  const rows = kept
    ? [kept, ...matching.filter((player) => player.key !== kept.key)]
    : matching;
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

  // What the panel keeps bright; null when no game, filter, search or group is on.
  const lit =
    !game && filter === "all" && !search.trim() && !inGroup
      ? null
      : new Set(matching.map((player) => player.key));
  const eligible =
    !game && filter === "all"
      ? null
      : new Set(inGame.map((player) => player.key));

  const { ref, remember } = useGlide(
    `${sort.key} ${sort.dir} ${filter} ${inGroup} ${picked}`,
  );
  // Changing what is listed lets go of the kept player; sorting and refreshes do not.
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      remember();
      setPick(undefined);
      set(value);
    };
  const sortBy = (key: PoolSortKey) => {
    remember();
    toggleSort(key);
  };

  /** Keeps a player, first clearing whatever would leave their row out. */
  const keep = (key: string | null) => {
    remember();
    const player = model.pool.find((each) => each.key === key);
    if (!player) {
      setPick(undefined);
      return;
    }
    if (inGroup && holdingOf(player, vipCount) !== inGroup) setGroup(null);
    const only = [player];
    if (queryPool(only, { search: "", filter, sort }).length === 0)
      setFilter("all");
    if (queryPool(only, { search, filter: "all", sort }).length === 0)
      setSearch("");
    const leaves = game && !playsIn(player.team, game) ? game.id : null;
    setPick({ key: player.key, leftGame: leaves });
    if (leaves) onChooseGame(leaves);
  };

  // Captains come first, so they take the places a row has room for.
  const vipsOf = (player: LivePoolPlayer): AvatarVip[] =>
    player.vipIndexes
      .map((index) => ({
        key: model.vips[index].key,
        name: model.vips[index].name,
        index,
        captain: player.captainVipIndexes.includes(index),
      }))
      .sort((a, b) => Number(b.captain) - Number(a.captain));
  const avatarHref = (vip: AvatarVip) => vipHref(vip.key);

  // Only a change of the term itself lets go: closing an empty search does not.
  const searchFor = (value: string) => {
    if (value.trim() !== search.trim()) {
      remember();
      setPick(undefined);
    }
    setSearch(value);
  };

  const listProps = {
    model,
    rows,
    sort,
    onSort: sortBy,
    filter,
    onFilter: change(setFilter),
    search,
    onSearch: searchFor,
    vipsOf,
    avatarHref,
    unrevealed,
  };

  return (
    <div ref={ref}>
      {stripView ? (
        <PlayerStrip
          view={stripView}
          group={inGroup}
          onGroup={change(setGroup)}
          lit={lit}
          eligible={eligible}
          picked={picked}
          listed={matching}
          onPick={keep}
        />
      ) : model.liveGolf?.projectedCut ? (
        <CutPanel
          cut={model.liveGolf.projectedCut}
          pool={model.pool}
          isPhone={isPhone}
          lit={lit}
          className={PANEL_EDGE}
        />
      ) : (
        <OwnershipPanel
          model={model}
          lit={lit}
          gameLine={!isPhone}
          className={PANEL_EDGE}
        />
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
        <PhoneList
          {...listProps}
          stripped={stripView !== null}
          stillToPlay={stillToPlay}
          picked={picked}
        />
      ) : (
        <PlayersTable {...listProps} />
      )}
    </div>
  );
}

export default PlayersView;
