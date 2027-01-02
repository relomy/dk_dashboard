import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { FinishView } from "../components/finish/FinishView";
import { PlainStandings } from "../components/finish/PlainStandings";
import PageMessage from "../components/PageMessage";
import {
  useEffectiveUsername,
  useRecentResults,
} from "../hooks/useRecentResults";
import { useReplay } from "../hooks/useReplay";
import { listSearch } from "../lib/listSearch";
import { cashLine } from "../lib/recentResults";

/** How long the page waits for the replay once the results are in, to draw only once. */
const REPLAY_WAIT_MS = 1000;

/**
 * Whether to draw the contest: when the replay has answered or has had its wait. It stays drawn, as
 * asking again for a replay that failed makes the request pending again.
 */
function useDrawn(
  contestId: string,
  ready: boolean,
  replayPending: boolean,
): boolean {
  const [drawn, setDrawn] = useState<string | null>(null);
  if (ready && !replayPending && drawn !== contestId) setDrawn(contestId);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => setDrawn(contestId), REPLAY_WAIT_MS);
    return () => clearTimeout(timer);
  }, [contestId, ready]);
  return ready && drawn === contestId;
}

function ContestStandings() {
  const { contestId } = useParams();
  const results = useRecentResults();
  const username = useEffectiveUsername();
  const [params] = useSearchParams();
  const search = listSearch(params);
  const back = `/contests${search}`;
  // Briefly waited for, so the picture is usually laid out once: a replay adds a control and marks.
  const replayQuery = useReplay(contestId ?? "");

  const ready = results.data !== undefined && username.data !== undefined;
  const drawn = useDrawn(contestId ?? "", ready, replayQuery.isPending);

  if (results.isError || username.isError) {
    return (
      <PageMessage title="Final standings" tone="error">
        Could not load the final standings. Please try again.
      </PageMessage>
    );
  }
  if (!results.data || username.data === undefined || !drawn) {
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

  const found = replayQuery.data?.replay;
  const shared = {
    contest,
    username: username.data,
    replay: found && found.vips.length > 0 ? found : null,
    back,
    search,
  };
  const line = cashLine(contest);
  return line === null ? (
    <PlainStandings key={contestId} {...shared} />
  ) : (
    <FinishView key={contestId} line={line} {...shared} />
  );
}

export default ContestStandings;
