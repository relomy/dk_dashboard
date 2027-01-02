import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPoints } from "../../lib/format";
import {
  buildStandings,
  isUserEntry,
  searchEntries,
  type FinishedContest,
  type ResultEntry,
  type StandingsItem,
} from "../../lib/recentResults";
import Payout from "../Payout";
import { EntryMark, YouBadge, type Mark } from "./EntryMark";

/** Sticky headings stop below the app header; `AppShell` publishes its height (the 2.8rem is only a fallback). */
const HEAD_CLASS =
  "sticky top-[var(--app-header-height,2.8rem)] z-10 bg-background";

const othersLabel = (count: number) =>
  `${count} ${count === 1 ? "other" : "others"}`;

function EntryRow({
  entry,
  rankLabel,
  mine,
  mark,
  indent = false,
}: {
  entry: ResultEntry;
  rankLabel: string;
  mine: boolean;
  mark: Mark;
  indent?: boolean;
}) {
  return (
    <TableRow
      data-mine={mine ? "true" : undefined}
      className={mine ? "bg-foreground/10 font-medium" : undefined}
    >
      <TableCell className="text-right">{rankLabel}</TableCell>
      <TableCell
        className={`wrap-anywhere whitespace-normal ${indent ? "pl-6" : ""}`}
      >
        <EntryMark
          mark={mark}
          name={entry.name}
          className="mr-1.5 inline-grid size-[18px] align-middle text-[7.5px]"
        />
        {entry.name}
        {mine ? <YouBadge className="ml-1.5" /> : null}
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
  markOf,
}: {
  item: Extract<StandingsItem, { kind: "tie" }>;
  username: string;
  markOf: (entry: ResultEntry) => Mark;
}) {
  const [open, setOpen] = useState(false);
  const mine = item.mineCount > 0;
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <>
      <TableRow
        data-mine={mine ? "true" : undefined}
        className={mine ? "bg-foreground/10 font-medium" : undefined}
      >
        <TableCell className="text-right">{item.rankLabel}</TableCell>
        <TableCell className="whitespace-normal">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="min-h-9 text-left underline"
          >
            {mine ? (
              <>
                {username} <YouBadge /> and {othersLabel(item.others)}
              </>
            ) : (
              `${item.entries.length} entries`
            )}
            <Chevron aria-hidden="true" className="ml-1 inline size-4" />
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
              mine={isUserEntry(entry, username)}
              mark={markOf(entry)}
              indent
            />
          ))
        : null}
    </>
  );
}

/** Every entry in rank order, large ties folded; a `query` shows its matches instead. */
export function StandingsTable({
  contest,
  username,
  query = "",
  markOf,
}: {
  contest: FinishedContest;
  username: string;
  query?: string;
  markOf: (entry: ResultEntry) => Mark;
}) {
  const searching = query.trim() !== "";
  const found = searching ? searchEntries(contest, query) : [];
  const isMine = (entry: ResultEntry) => isUserEntry(entry, username);
  const row = (entry: ResultEntry, rankLabel: string, key: string) => (
    <EntryRow
      key={key}
      entry={entry}
      rankLabel={rankLabel}
      mine={isMine(entry)}
      mark={markOf(entry)}
    />
  );
  return (
    <>
      <Table scrollBox={false}>
        <TableHeader>
          <TableRow>
            <TableHead className={`${HEAD_CLASS} text-right`}>Rank</TableHead>
            <TableHead className={HEAD_CLASS}>Name</TableHead>
            <TableHead className={`${HEAD_CLASS} text-right`}>Points</TableHead>
            <TableHead className={`${HEAD_CLASS} text-right`}>Payout</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {searching
            ? found.map(({ entry, rankLabel }, index) =>
                row(entry, rankLabel, `${entry.name}-${index}`),
              )
            : buildStandings(contest, isMine).map((item, index) => {
                if (item.kind === "divider") {
                  return (
                    <TableRow key="divider" data-divider="true">
                      <TableCell
                        colSpan={4}
                        className="border-y border-cash-line bg-cash-line-muted text-center text-xs font-semibold"
                      >
                        {item.label}
                      </TableCell>
                    </TableRow>
                  );
                }
                return item.kind === "tie" ? (
                  <TieRows
                    key={item.key}
                    item={item}
                    username={username}
                    markOf={markOf}
                  />
                ) : (
                  row(
                    item.entry,
                    item.rankLabel,
                    `${item.entry.rank}-${item.entry.name}-${index}`,
                  )
                );
              })}
        </TableBody>
      </Table>
      {searching && found.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No entries match "{query.trim()}".
        </p>
      ) : null}
    </>
  );
}
