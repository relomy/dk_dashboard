import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import PageMessage from "../components/PageMessage";
import PositionBar from "../components/PositionBar";
import {
  useEffectiveUsername,
  useRecentResults,
} from "../hooks/useRecentResults";
import { formatPoints } from "../lib/format";
import {
  buildStandings,
  formatContestDate,
  formatPayout,
  isUserEntry,
  positionOf,
  searchEntries,
  sportLabel,
  type FinishedContest,
  type ResultEntry,
  type StandingsItem,
} from "../lib/recentResults";

/** Sticky headings stop below the app header, which is not part of this page. */
const HEAD_CLASS = "sticky top-[3.1rem] z-10 bg-background";

function EntryRow({
  entry,
  rankLabel,
  mine,
  jumpTarget = false,
  indent = false,
}: {
  entry: ResultEntry;
  rankLabel: string;
  mine: boolean;
  jumpTarget?: boolean;
  indent?: boolean;
}) {
  return (
    <TableRow
      data-mine={mine ? "true" : undefined}
      data-jump-target={jumpTarget ? "true" : undefined}
      className={mine ? "bg-cashing/15 font-medium" : undefined}
    >
      <TableCell className="text-right">{rankLabel}</TableCell>
      <TableCell
        className={`break-words whitespace-normal ${indent ? "pl-6" : ""}`}
      >
        {entry.name}
      </TableCell>
      <TableCell className="text-right">{formatPoints(entry.points)}</TableCell>
      <TableCell className="text-right">
        {formatPayout(entry.payoutCents)}
      </TableCell>
    </TableRow>
  );
}

function TieRows({
  item,
  username,
  open,
  onToggle,
  jumpTarget,
  isMine,
}: {
  item: Extract<StandingsItem, { kind: "tie" }>;
  username: string;
  open: boolean;
  onToggle: () => void;
  jumpTarget: boolean;
  isMine: (entry: ResultEntry) => boolean;
}) {
  const first = item.entries[0];
  const same = item.entries.every(
    (entry) =>
      entry.points === first?.points &&
      entry.payoutCents === first?.payoutCents,
  );
  const mine = item.mineCount > 0;
  return (
    <>
      <TableRow
        data-mine={mine ? "true" : undefined}
        data-jump-target={jumpTarget ? "true" : undefined}
        className={mine ? "bg-cashing/15 font-medium" : undefined}
      >
        <TableCell className="text-right">{item.rankLabel}</TableCell>
        <TableCell className="whitespace-normal">
          <button
            type="button"
            aria-expanded={open}
            onClick={onToggle}
            className="text-left underline"
          >
            {mine ? (
              <>
                {username}{" "}
                <span className="rounded bg-cashing/25 px-1 text-xs">you</span>{" "}
                and {item.entries.length - item.mineCount} others
              </>
            ) : (
              `${item.entries.length} entries`
            )}
          </button>
        </TableCell>
        <TableCell className="text-right">
          {same ? formatPoints(first?.points) : ""}
        </TableCell>
        <TableCell className="text-right">
          {same ? formatPayout(first?.payoutCents ?? null) : ""}
        </TableCell>
      </TableRow>
      {open
        ? item.entries.map((entry, index) => (
            <EntryRow
              key={`${entry.name}-${index}`}
              entry={entry}
              rankLabel={item.rankLabel}
              mine={isMine(entry)}
              indent
            />
          ))
        : null}
    </>
  );
}

function ResultCard({
  contest,
  entry,
  username,
}: {
  contest: FinishedContest;
  entry: ResultEntry;
  username: string;
}) {
  const position = positionOf(contest, entry);
  return (
    <section
      aria-label="Your result"
      className="grid gap-2 rounded-lg border p-3"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">
          {username}{" "}
          <span className="rounded bg-cashing/25 px-1 text-xs">you</span>
        </span>
        <span className="text-sm font-semibold">
          {formatPayout(entry.payoutCents)}
        </span>
      </div>
      <p className="text-sm">
        Rank {position.rankLabel} of {position.fieldSize}
        {position.tiedWith > 0
          ? ` · tied with ${position.tiedWith} others`
          : ""}
      </p>
      <p className="text-xs text-muted-foreground">
        {formatPoints(entry.points)} points
        {position.distance ? ` · ${position.distance.label}` : ""}
      </p>
      <PositionBar position={position} />
    </section>
  );
}

function Standings({
  contest,
  username,
}: {
  contest: FinishedContest;
  username: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [jumps, setJumps] = useState(0);
  const body = useRef<HTMLTableSectionElement | null>(null);
  const isMine = (entry: ResultEntry) => isUserEntry(entry, username);
  const mineEntry = contest.entries.find(isMine);
  const searching = query.trim() !== "";

  useEffect(() => {
    if (jumps > 0) {
      body.current
        ?.querySelector("[data-jump-target]")
        ?.scrollIntoView?.({ block: "center", behavior: "smooth" });
    }
  }, [jumps]);

  const items = buildStandings(contest, isMine);
  const firstMine = items.findIndex(
    (item) =>
      (item.kind === "entry" && item.mine) ||
      (item.kind === "tie" && item.mineCount > 0),
  );
  const found = searching ? searchEntries(contest, query) : [];
  const toggle = (key: string) => {
    const next = new Set(open);
    if (!next.delete(key)) {
      next.add(key);
    }
    setOpen(next);
  };

  return (
    <>
      <div className="grid gap-1">
        <label htmlFor="find-name" className="text-xs font-medium">
          Find a name
        </label>
        <Input
          id="find-name"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <table className="w-full text-sm">
        <TableHeader>
          <TableRow>
            <TableHead className={`${HEAD_CLASS} text-right`}>Rank</TableHead>
            <TableHead className={HEAD_CLASS}>Name</TableHead>
            <TableHead className={`${HEAD_CLASS} text-right`}>Points</TableHead>
            <TableHead className={`${HEAD_CLASS} text-right`}>Payout</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody ref={body}>
          {searching
            ? found.map(({ entry, rankLabel }, index) => (
                <EntryRow
                  key={`${entry.rank}-${entry.name}-${index}`}
                  entry={entry}
                  rankLabel={rankLabel}
                  mine={isMine(entry)}
                />
              ))
            : items.map((item, index) => {
                if (item.kind === "divider") {
                  return (
                    <TableRow key={`divider-${index}`} data-divider="true">
                      <TableCell
                        colSpan={4}
                        className="border-y border-cash-line bg-cash-line-muted text-center text-xs font-semibold"
                      >
                        {item.label}
                      </TableCell>
                    </TableRow>
                  );
                }
                if (item.kind === "tie") {
                  return (
                    <TieRows
                      key={item.key}
                      item={item}
                      username={username}
                      open={open.has(item.key)}
                      onToggle={() => toggle(item.key)}
                      jumpTarget={index === firstMine}
                      isMine={isMine}
                    />
                  );
                }
                return (
                  <EntryRow
                    key={`${item.entry.rank}-${item.entry.name}-${index}`}
                    entry={item.entry}
                    rankLabel={item.rankLabel}
                    mine={item.mine}
                    jumpTarget={index === firstMine}
                  />
                );
              })}
        </TableBody>
      </table>
      {searching && found.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No entries match "{query.trim()}".
        </p>
      ) : null}
      {mineEntry ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-2 text-sm">
            <span>
              {positionOf(contest, mineEntry).rankLabel} ·{" "}
              {formatPoints(mineEntry.points)} ·{" "}
              {formatPayout(mineEntry.payoutCents)}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery("");
                setJumps(jumps + 1);
              }}
            >
              Jump to my entry
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function ContestStandings() {
  const { contestId } = useParams();
  const results = useRecentResults();
  const username = useEffectiveUsername();

  if (results.isError || username.isError) {
    return (
      <PageMessage title="Final standings" tone="error">
        Could not load the final standings. Please try again.
      </PageMessage>
    );
  }
  if (!results.data || username.data === undefined) {
    return <PageMessage title="Final standings">Loading…</PageMessage>;
  }

  const contest = results.data.results?.contests.find(
    (item) => item.contestId === contestId,
  );
  if (!contest) {
    return (
      <PageMessage title="Final standings">
        {results.data.results === null
          ? "No results have been published yet."
          : "This contest is not in the results. Results are kept for 30 days."}{" "}
        <Link to="/my-contests" className="underline">
          Back to My contests
        </Link>
      </PageMessage>
    );
  }

  const mineEntry = contest.entries.find((entry) =>
    isUserEntry(entry, username.data),
  );

  return (
    <div
      className={`mx-auto grid w-full max-w-4xl gap-4 p-4 sm:p-6 ${mineEntry ? "pb-24 sm:pb-24" : ""}`}
    >
      <div className="grid gap-1">
        <Link to="/my-contests" className="text-xs underline">
          My contests
        </Link>
        <h1 className="font-heading text-lg font-semibold tracking-tight">
          {contest.name}
        </h1>
        <p className="text-xs text-muted-foreground">
          {formatContestDate(contest.startTime)} · {sportLabel(contest.sport)} ·{" "}
          {contest.entries.length} entries
          {contest.paidPlaces === null
            ? ""
            : ` · ${contest.paidPlaces} paid places`}
        </p>
      </div>
      {mineEntry ? (
        <ResultCard
          contest={contest}
          entry={mineEntry}
          username={username.data}
        />
      ) : null}
      <Standings contest={contest} username={username.data} />
    </div>
  );
}

export default ContestStandings;
