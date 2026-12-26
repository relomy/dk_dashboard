import { Link } from "react-router-dom";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import NoEntriesMessage from "../components/NoEntriesMessage";
import PageMessage from "../components/PageMessage";
import {
  useEffectiveUsername,
  useRecentResults,
} from "../hooks/useRecentResults";
import { formatPoints } from "../lib/format";
import {
  findUserEntries,
  formatContestDate,
  formatPayout,
} from "../lib/recentResults";

function MyContests() {
  const results = useRecentResults();
  const username = useEffectiveUsername();

  if (results.isError || username.isError) {
    return (
      <PageMessage title="My contests" tone="error">
        Could not load your contests. Please try again.
      </PageMessage>
    );
  }
  if (!results.data || username.data === undefined) {
    return <PageMessage title="My contests">Loading…</PageMessage>;
  }
  if (results.data.results === null) {
    return (
      <PageMessage title="My contests">
        No results have been published yet.
      </PageMessage>
    );
  }

  const rows = findUserEntries(results.data.results, username.data);
  if (rows.length === 0) {
    return (
      <PageMessage title="My contests">
        <NoEntriesMessage username={username.data} withLink />
      </PageMessage>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-4xl gap-4 p-4 sm:p-6">
      <h1 className="font-heading text-lg font-semibold tracking-tight">
        My contests
      </h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="hidden sm:table-cell">Sport</TableHead>
            <TableHead>Contest</TableHead>
            <TableHead className="hidden sm:table-cell">Date</TableHead>
            <TableHead className="text-right">Rank</TableHead>
            <TableHead className="text-right">Points</TableHead>
            <TableHead className="text-right">Payout</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ contest, best }) => (
            <TableRow key={contest.contestId}>
              <TableCell className="hidden sm:table-cell">
                {contest.sport.toUpperCase()}
              </TableCell>
              <TableCell className="whitespace-normal">
                <Link
                  to={`/my-contests/${encodeURIComponent(contest.contestId)}`}
                  className="underline"
                >
                  {contest.name}
                </Link>
                {/* Sport and Date columns are hidden below sm, so they sit here and rank, points and payout fit. */}
                <div className="text-xs text-muted-foreground sm:hidden">
                  {contest.sport.toUpperCase()} ·{" "}
                  {formatContestDate(contest.startTime)}
                </div>
              </TableCell>
              <TableCell className="hidden sm:table-cell">
                {formatContestDate(contest.startTime)}
              </TableCell>
              <TableCell className="text-right">
                {best.rank} of {contest.entries.length}
              </TableCell>
              <TableCell className="text-right">
                {formatPoints(best.points)}
              </TableCell>
              <TableCell className="text-right">
                {formatPayout(best.payoutCents)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default MyContests;
