import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type {
  PoolFilter,
  PoolSort,
  PoolSortKey,
} from "../../lib/livePlayersQuery";
import { FIGURE_LABEL, type SmallFigure } from "../../lib/playerList";
import { CPT_WIDTH, SMALL_WIDTHS } from "./presentation";

const FILTER_LABEL: Record<PoolFilter, string> = {
  all: "All",
  "still-to-play": "Still to play",
  "on-a-vip": "On a VIP",
};

const SORT_LABEL: Record<PoolSortKey, string> = {
  own: "Own",
  points: "Points",
  value: "Value",
  salary: "Salary",
  name: "A–Z",
};

const ICON_BUTTON =
  "grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground";

/** The filters as text with their counts. */
export function FilterButtons({
  filters,
  filter,
  onFilter,
}: {
  filters: { key: PoolFilter; count: number }[];
  filter: PoolFilter;
  onFilter: (filter: PoolFilter) => void;
}) {
  return (
    // Long counts scroll the filters, never the page.
    <div
      role="group"
      aria-label="Filter players"
      className="flex min-w-0 flex-1 gap-[18px] overflow-x-auto max-[379px]:gap-[13px]"
    >
      {filters.map(({ key, count }) => (
        <button
          key={key}
          type="button"
          aria-pressed={filter === key}
          onClick={() => onFilter(key)}
          className={cn(
            "h-11 min-w-9 shrink-0 text-left whitespace-nowrap [--focus-offset:-2px]",
            filter === key
              ? "text-base font-[650]"
              : "text-[15px] font-medium text-muted-foreground",
          )}
        >
          {FILTER_LABEL[key]}{" "}
          <small className="text-[13px] font-normal text-muted-foreground">
            {count}
          </small>
        </button>
      ))}
    </div>
  );
}

/** The filters with their counts, and a search icon that opens a field in their place. */
export function FilterBar({
  filters,
  filter,
  onFilter,
  search,
  onSearch,
  note,
  listed,
}: {
  filters: { key: PoolFilter; count: number }[];
  filter: PoolFilter;
  onFilter: (filter: PoolFilter) => void;
  search: string;
  onSearch: (search: string) => void;
  /** Sits before the search icon. */
  note: React.ReactNode;
  /** How many players the list has, shown first; null where the filters carry the counts. */
  listed: number | null;
}) {
  const count =
    listed === null ? null : `${listed} ${listed === 1 ? "player" : "players"}`;
  const [opened, setOpened] = useState(false);
  const open = opened || search !== "";
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    (open ? input : trigger).current?.focus();
  }, [open]);

  const close = () => {
    onSearch("");
    setOpened(false);
  };

  const announced =
    count === null ? null : (
      <p role="status" className={open ? "sr-only" : "shrink-0 text-[13px]"}>
        {count}
      </p>
    );

  if (open) {
    return (
      <div className="flex h-[52px] items-center gap-1 pt-2 pr-1.5 pl-4">
        {announced}
        <input
          ref={input}
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") close();
          }}
          placeholder="Player or team"
          aria-label="Search player or team"
          className="h-10 min-w-0 flex-1 rounded-[10px] border border-foreground/[0.13] bg-transparent px-3 text-base placeholder:text-muted-foreground"
        />
        <button
          type="button"
          aria-label="Close search"
          onClick={close}
          className={ICON_BUTTON}
        >
          <X aria-hidden="true" className="size-[18px]" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-[52px] items-center gap-2 pt-2 pr-1.5 pl-4">
      {announced}
      {filters.length > 0 ? (
        <FilterButtons filters={filters} filter={filter} onFilter={onFilter} />
      ) : (
        <span className="flex-1" />
      )}
      {note}
      <button
        ref={trigger}
        type="button"
        aria-label="Search"
        onClick={() => setOpened(true)}
        className={ICON_BUTTON}
      >
        <Search aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}

/** The sorts, with an arrow on the active one, and the small figures' column labels. */
export function SortBar({
  sorts,
  sort,
  onSort,
  small,
}: {
  sorts: PoolSortKey[];
  sort: PoolSort;
  onSort: (key: PoolSortKey) => void;
  small: SmallFigure[];
}) {
  return (
    <div className="flex h-[38px] items-center border-b px-4 text-[13px] text-muted-foreground">
      <div role="group" aria-label="Sort by" className="mr-auto flex">
        {sorts.map((key) => {
          const active = sort.key === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => onSort(key)}
              className={cn(
                "h-9 min-w-9 pr-[13px] text-left whitespace-nowrap [--focus-offset:-2px] max-[379px]:pr-[9px]",
                active && "font-semibold text-foreground",
              )}
            >
              {SORT_LABEL[key]}
              {active ? (
                <>
                  <span aria-hidden="true">
                    {sort.dir === "desc" ? " ↓" : " ↑"}
                  </span>
                  <span className="sr-only">
                    , {sort.dir === "desc" ? "descending" : "ascending"}
                  </span>
                </>
              ) : null}
            </button>
          );
        })}
      </div>
      {small.map((figure, index) => (
        <span
          key={figure}
          aria-hidden="true"
          className={cn(
            "text-right text-xs",
            SMALL_WIDTHS[index],
            figure === "cpt" && CPT_WIDTH,
          )}
        >
          {FIGURE_LABEL[figure]}
        </span>
      ))}
    </div>
  );
}
