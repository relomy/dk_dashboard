import { useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { ContestRow } from "../components/contests/ContestRow";
import NoEntriesMessage from "../components/NoEntriesMessage";
import PageMessage from "../components/PageMessage";
import { useContests, type ContestsData } from "../hooks/useContests";
import { finishedDays, type ContestItem } from "../lib/contestList";
import { phoneSportLabel } from "../lib/phoneSports";
import { cashedSummary, findUserEntries } from "../lib/recentResults";
import { useRecentResults } from "../hooks/useRecentResults";

const CONTROL = "h-11 md:h-9";

function Group({
  heading,
  children,
}: {
  heading: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="px-4 pt-5 pb-1.5 text-[13px] font-semibold text-muted-foreground">
        {heading}
      </h2>
      <ul>{children}</ul>
    </section>
  );
}

/** A day's contests; those known to have had no VIPs are folded behind a button. */
function Day({
  heading,
  items,
  own,
  search,
}: {
  heading: string;
  items: ContestItem[];
  own: boolean;
  search: string;
}) {
  const [open, setOpen] = useState(false);
  const empty = own ? [] : items.filter((item) => item.margins?.length === 0);
  return (
    <Group heading={heading}>
      {items
        .filter((item) => open || !empty.includes(item))
        .map((item) => (
          <ContestRow
            key={item.contestId}
            item={item}
            own={own}
            search={search}
          />
        ))}
      {empty.length > 0 ? (
        <li className="border-b">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="block min-h-11 w-full pr-4 pl-[54px] text-left text-[13px] text-muted-foreground [--focus-offset:-2px]"
          >
            {open ? "Hide" : "Show"} {empty.length} without VIPs
          </button>
        </li>
      ) : null}
    </Group>
  );
}

/** Says what part of the list is missing. */
function Missing({ data }: { data: ContestsData }) {
  if (data.failed.length === 0 && !data.unsupported) return null;
  return (
    <div role="alert" className="px-4 pt-3 text-[13px] text-status-error">
      {data.failed.length > 0 ? (
        <p>
          Part of the list could not be loaded: {data.failed.join(", ")}.{" "}
          <Button type="button" variant="outline" onClick={data.retry}>
            Try again
          </Button>
        </p>
      ) : null}
      {data.unsupported ? <p>{data.unsupported}</p> : null}
    </div>
  );
}

/** "friend · last 30 days · cashed 2 of 3", over the sport shown. */
function OwnSummary({ username, sport }: { username: string; sport: string }) {
  const results = useRecentResults().data?.results;
  if (!results) return null;
  const cashed = cashedSummary(
    findUserEntries(results, username).filter(
      ({ contest }) => !sport || contest.sport.toLowerCase() === sport,
    ),
  );
  return (
    <p className="px-4 pt-2 text-xs text-muted-foreground">
      {username} · last 30 days{cashed ? ` · ${cashed}` : ""}
    </p>
  );
}

/** The running, upcoming and finished contests shown. */
function List({
  items,
  now,
  own,
  sport,
  search,
  weeks,
  partial,
  onOlder,
}: {
  items: ContestItem[];
  now: number;
  own: boolean;
  sport: string;
  search: string;
  weeks: number;
  /** Part of the list is missing, so an empty one says nothing about the contests. */
  partial: boolean;
  onOlder: (weeks: number) => void;
}) {
  // The user's own results are kept for 30 days, so all of them show.
  const { days, olderWeeks } = finishedDays(items, now, own ? Infinity : weeks);
  const groups = [
    { heading: "Running now", kind: "running" },
    { heading: "Upcoming", kind: "upcoming" },
  ].map(({ heading, kind }) => ({
    heading,
    rows: items.filter((item) => item.kind === kind),
  }));
  const label = sport ? `${phoneSportLabel(sport)} ` : "";
  return (
    <>
      {groups.map(({ heading, rows }) =>
        rows.length === 0 ? null : (
          <Group key={heading} heading={heading}>
            {rows.map((item) => (
              <ContestRow
                key={item.contestId}
                item={item}
                own={own}
                search={search}
              />
            ))}
          </Group>
        ),
      )}
      {days.map((day) => (
        <Day
          key={day.heading}
          heading={day.heading}
          items={day.items}
          own={own}
          search={search}
        />
      ))}
      {items.length === 0 ? (
        partial ? null : (
          <p className="px-4 pt-7 text-sm text-muted-foreground">
            No {label}contests{own ? " of yours" : ""} yet.
          </p>
        )
      ) : days.length === 0 && olderWeeks !== null ? (
        <p className="px-4 pt-7 text-sm text-muted-foreground">
          No finished {label}contests in the last{" "}
          {weeks === 1 ? "week" : `${weeks} weeks`}.
        </p>
      ) : null}
      {olderWeeks === null ? null : (
        <div className="px-4 pt-4">
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            onClick={() => onOlder(olderWeeks)}
          >
            Show older contests
          </Button>
        </div>
      )}
    </>
  );
}

/** Every sport's contests: running, upcoming, then finished by day. */
function Contests() {
  const data = useContests();
  const [params, setParams] = useSearchParams();
  const sport = params.get("sport")?.toLowerCase() ?? "";
  const wantsOwn = params.get("mine") === "1";
  const weeks = Math.max(1, Math.floor(Number(params.get("weeks"))) || 1);

  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  if (data.loading) {
    return <PageMessage title="Contests">Loading contests…</PageMessage>;
  }

  const entered = data.items.some((item) => item.mine);
  const own = wantsOwn && entered;
  const items = data.items.filter(
    (item) => (!sport || item.sport === sport) && (!own || item.mine),
  );
  const sports = [...new Set([...data.items.map((item) => item.sport), sport])]
    .filter(Boolean)
    .sort((a, b) => phoneSportLabel(a).localeCompare(phoneSportLabel(b)));
  const search = params.size > 0 ? `?${params.toString()}` : "";

  return (
    <div className="mx-auto w-full max-w-3xl pb-8">
      <div className="flex items-center gap-2 px-4 pt-4">
        <h1 className="mr-auto font-heading text-[22px] font-semibold tracking-tight">
          Contests
        </h1>
        {entered ? (
          <Button
            type="button"
            variant={own ? "default" : "outline"}
            aria-pressed={own}
            className={CONTROL}
            onClick={() => set("mine", own ? null : "1")}
          >
            Mine
          </Button>
        ) : null}
        <div className="w-36 min-w-0">
          <NativeSelect
            aria-label="Sport"
            className={CONTROL}
            value={sport}
            onChange={(event) => set("sport", event.target.value)}
          >
            <option value="">All sports</option>
            {sports.map((key) => (
              <option key={key} value={key}>
                {phoneSportLabel(key)}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <Missing data={data} />
      {own && data.username ? (
        <OwnSummary username={data.username} sport={sport} />
      ) : null}
      {/* Only the old My contests address asks for "Mine" from someone with no entries. */}
      {wantsOwn && !entered && data.username && data.hasResults !== null ? (
        <p className="px-4 pt-3 text-[13px] text-muted-foreground">
          {data.hasResults ? (
            <NoEntriesMessage username={data.username} withLink />
          ) : (
            "No results have been published yet."
          )}
        </p>
      ) : null}
      <List
        items={items}
        now={data.now}
        own={own}
        sport={sport}
        search={search}
        weeks={weeks}
        partial={data.failed.length > 0 || data.unsupported !== null}
        onOlder={(next) => set("weeks", String(next))}
      />
    </div>
  );
}

export default Contests;
