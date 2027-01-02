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

function ContestStandings() {
  const { contestId } = useParams();
  const results = useRecentResults();
  const username = useEffectiveUsername();
  const [params] = useSearchParams();
  const search = listSearch(params);
  const back = `/contests${search}`;
  // Waited for with the results, so the picture is laid out once: a replay adds a control and marks.
  const replayQuery = useReplay(contestId ?? "");

  if (results.isError || username.isError) {
    return (
      <PageMessage title="Final standings" tone="error">
        Could not load the final standings. Please try again.
      </PageMessage>
    );
  }
  if (!results.data || username.data === undefined || replayQuery.isPending) {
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
