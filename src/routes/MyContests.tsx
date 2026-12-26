import { Link } from "react-router-dom";
import NoEntriesMessage from "../components/NoEntriesMessage";
import PageMessage from "../components/PageMessage";
import PositionBar from "../components/PositionBar";
import {
  useEffectiveUsername,
  useRecentResults,
} from "../hooks/useRecentResults";
import {
  cashedSummary,
  findUserEntries,
  formatPayout,
  groupContestsByDay,
  sportLabel,
  type ContestRow,
} from "../lib/recentResults";

function payoutClass(cents: number | null): string {
  return cents !== null && cents > 0
    ? "font-semibold text-cashing"
    : "text-muted-foreground";
}

function payoutText(cents: number | null): string {
  return cents === 0 ? "No payout" : formatPayout(cents);
}

function distanceClass(kind: "above" | "on" | "below"): string {
  return kind === "below" ? "text-non-cashing" : "text-cashing";
}

function ContestLink({ row }: { row: ContestRow }) {
  const { contest, entry, position } = row;
  return (
    <Link
      to={`/my-contests/${encodeURIComponent(contest.contestId)}`}
      className="grid gap-2 rounded-lg border p-3 hover:bg-muted/50"
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 font-medium">{contest.name}</span>
        <span className={`shrink-0 text-sm ${payoutClass(entry.payoutCents)}`}>
          {payoutText(entry.payoutCents)}
        </span>
      </span>
      <PositionBar position={position} />
      <span className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
        <span>
          {sportLabel(contest.sport)} · {position.rankLabel} of{" "}
          {position.fieldSize}
        </span>
        {position.distance ? (
          <span className={distanceClass(position.distance.kind)}>
            {position.distance.label}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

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

  const groups = groupContestsByDay(rows);
  const cashed = cashedSummary(rows);

  return (
    <div className="mx-auto grid w-full max-w-4xl gap-4 p-4 sm:p-6">
      <div className="grid gap-1">
        <h1 className="font-heading text-lg font-semibold tracking-tight">
          My contests
        </h1>
        <p className="text-xs text-muted-foreground">
          {username.data} · last 30 days{cashed ? ` · ${cashed}` : ""}
        </p>
      </div>
      {groups.map((group) => (
        <section key={group.heading} className="grid gap-2">
          <h2 className="text-xs font-semibold text-muted-foreground">
            {group.heading}
          </h2>
          {group.rows.map((row) => (
            <ContestLink key={row.contest.contestId} row={row} />
          ))}
        </section>
      ))}
    </div>
  );
}

export default MyContests;
