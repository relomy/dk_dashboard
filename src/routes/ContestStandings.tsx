import { ChevronDown, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import PageMessage from "../components/PageMessage";
import { ReplayLink } from "../components/replay/ReplayLink";
import Payout from "../components/Payout";
import PositionBar from "../components/PositionBar";
import {
  useEffectiveUsername,
  useRecentResults,
} from "../hooks/useRecentResults";
import { formatPoints } from "../lib/format";
import { sportName } from "../lib/sport";
import { listSearch } from "../lib/listSearch";
import {
  buildStandings,
  formatContestDate,
  isUserEntry,
  positionOf,
  searchEntries,
  type FinishedContest,
  type ResultEntry,
  type StandingsItem,
} from "../lib/recentResults";

/** Sticky headings stop below the app header; `AppShell` publishes its height (the 2.8rem is only a fallback). */
const HEAD_CLASS =
  "sticky top-[var(--app-header-height,2.8rem)] z-10 bg-background";

function othersLabel(count: number): string {
  return `${count} ${count === 1 ? "other" : "others"}`;
}

function YouBadge() {
  return (
    <Badge className="h-auto rounded bg-foreground/20 px-1 text-foreground">
      you
    </Badge>
  );
}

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
      className={mine ? "bg-foreground/10 font-medium" : undefined}
    >
      <TableCell className="text-right">{rankLabel}</TableCell>
      <TableCell
        className={`break-words whitespace-normal ${indent ? "pl-6" : ""}`}
      >
        {entry.name}
      </TableCell>
      <TableCell className="text-right">{formatPoints(entry.points)}</TableCell>
      <TableCell className="text-right">
        <Payout cents={entry.payoutCents} />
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
  const mine = item.mineCount > 0;
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <>
      <TableRow
        data-mine={mine ? "true" : undefined}
        data-jump-target={jumpTarget ? "true" : undefined}
        className={mine ? "bg-foreground/10 font-medium" : undefined}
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
                {username} <YouBadge /> and {othersLabel(item.others)}
              </>
            ) : (
              `${item.entries.length} entries`
            )}
            <Chevron aria-hidden className="ml-1 inline size-4" />
          </button>
        </TableCell>
        <TableCell className="text-right">
          {item.shared ? formatPoints(item.shared.points) : ""}
        </TableCell>
        <TableCell className="text-right">
          {item.shared ? <Payout cents={item.shared.payoutCents} /> : null}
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

function itemKey(item: StandingsItem, index: number): string {
  if (item.kind === "tie") {
    return item.key;
  }
  return item.kind === "divider"
    ? `divider-${index}`
    : `${item.entry.rank}-${item.entry.name}-${index}`;
}

/** One body row of the standings: a divider, a folded tie or a single entry. */
function StandingsRow({
  item,
  username,
  open,
  onToggle,
  jumpTarget,
  isMine,
}: {
  item: StandingsItem;
  username: string;
  open: boolean;
  onToggle: () => void;
  jumpTarget: boolean;
  isMine: (entry: ResultEntry) => boolean;
}) {
  if (item.kind === "divider") {
    return (
      <TableRow data-divider="true">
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
        item={item}
        username={username}
        open={open}
        onToggle={onToggle}
        jumpTarget={jumpTarget}
        isMine={isMine}
      />
    );
  }
  return (
    <EntryRow
      entry={item.entry}
      rankLabel={item.rankLabel}
      mine={item.mine}
      jumpTarget={jumpTarget}
    />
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
  const position = positionOf(contest, entry, (other) =>
    isUserEntry(other, username),
  );
  return (
    <section
      aria-label="Your result"
      className="grid gap-2 rounded-lg border p-3"
    >
      <p className="font-medium">
        {username} <YouBadge />
      </p>
      <p className="flex items-baseline justify-between gap-3 text-2xl font-semibold">
        <span>
          <span className="sr-only">Rank </span>
          {position.rankLabel}{" "}
          <span className="text-sm font-normal text-muted-foreground">
            of {position.fieldSize}
          </span>
        </span>
        <Payout cents={entry.payoutCents} />
      </p>
      <p className="text-xs text-muted-foreground">
        {position.tiedWith > 0
          ? `Tied with ${othersLabel(position.tiedWith)} · `
          : ""}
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
        <Label htmlFor="find-name" className="text-xs">
          Find a name
        </Label>
        <Input
          id="find-name"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <Table scrollBox={false}>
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
            : items.map((item, index) => (
                <StandingsRow
                  key={itemKey(item, index)}
                  item={item}
                  username={username}
                  open={item.kind === "tie" && open.has(item.key)}
                  onToggle={() => item.kind === "tie" && toggle(item.key)}
                  jumpTarget={index === firstMine}
                  isMine={isMine}
                />
              ))}
        </TableBody>
      </Table>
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
              <Payout cents={mineEntry.payoutCents} />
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
  const [params] = useSearchParams();
  const back = `/contests${listSearch(params)}`;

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
        <Link to={back} className="underline">
          Back to Contests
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
        <Link to={back} className="text-xs underline">
          Contests
        </Link>
        <h1 className="font-heading text-lg font-semibold tracking-tight">
          {contest.name}
        </h1>
        <p className="text-xs text-muted-foreground">
          {formatContestDate(contest.startTime)} · {sportName(contest.sport)} ·{" "}
          {contest.entries.length} entries
          {contest.paidPlaces === null
            ? ""
            : ` · ${contest.paidPlaces} paid places`}
        </p>
      </div>
      <ReplayLink
        contestId={contest.contestId}
        search={listSearch(params)}
        className="h-11 justify-between rounded-md border px-3 text-sm hover:bg-card"
      />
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
