import { useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import PageMessage from "../components/PageMessage";
import {
  useEffectiveUsername,
  useRecentResults,
} from "../hooks/useRecentResults";
import { formatPoints } from "../lib/format";
import {
  formatContestDate,
  formatPayout,
  isUserEntry,
} from "../lib/recentResults";

function ContestStandings() {
  const { contestId } = useParams();
  const results = useRecentResults();
  const username = useEffectiveUsername();
  const firstMine = useRef<HTMLTableRowElement | null>(null);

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

  const mine = contest.entries.map((entry) =>
    isUserEntry(entry, username.data),
  );
  const firstMineIndex = mine.indexOf(true);

  return (
    <div className="mx-auto grid w-full max-w-4xl gap-4 p-4 sm:p-6">
      <div className="grid gap-1">
        <Link to="/my-contests" className="text-xs underline">
          My contests
        </Link>
        <h1 className="font-heading text-lg font-semibold tracking-tight">
          {contest.name}
        </h1>
        <p className="text-xs text-muted-foreground">
          Final standings · {contest.sport.toUpperCase()} ·{" "}
          {formatContestDate(contest.startTime)} · {contest.entries.length}{" "}
          entries
        </p>
        {firstMineIndex >= 0 ? (
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                firstMine.current?.scrollIntoView({
                  block: "center",
                  behavior: "smooth",
                })
              }
            >
              Jump to my entry
            </Button>
          </div>
        ) : null}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="text-right">Rank</TableHead>
            <TableHead>Name</TableHead>
            <TableHead className="text-right">Points</TableHead>
            <TableHead className="text-right">Payout</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {contest.entries.map((entry, index) => (
            <TableRow
              key={`${entry.rank}-${entry.name}-${index}`}
              ref={index === firstMineIndex ? firstMine : undefined}
              data-mine={mine[index] ? "true" : undefined}
              className={mine[index] ? "bg-cashing/15 font-medium" : undefined}
            >
              <TableCell className="text-right">{entry.rank}</TableCell>
              <TableCell>{entry.name}</TableCell>
              <TableCell className="text-right">
                {formatPoints(entry.points)}
              </TableCell>
              <TableCell className="text-right">
                {formatPayout(entry.payoutCents)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default ContestStandings;
