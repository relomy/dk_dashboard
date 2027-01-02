import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { standingOf } from "../../lib/finish";
import { formatPoints } from "../../lib/format";
import type { FinishedContest } from "../../lib/recentResults";
import type { Replay } from "../../lib/replay";
import { Counts, Title } from "./Headline";
import { markFrom } from "./markFrom";
import { MyEntryBar } from "./MyEntryBar";
import Payout from "../Payout";
import { ReplaySlate } from "./ReplaySlate";
import { StandingsTable } from "./StandingsTable";

/** With no cash line there is nothing to draw around: the user's rank, the replay and the table. */
export function PlainStandings({
  contest,
  username,
  replay,
  back,
  search,
}: {
  contest: FinishedContest;
  username: string;
  replay: Replay | null;
  back: string;
  search: string;
}) {
  const [query, setQuery] = useState("");
  const standing = standingOf(contest, username);
  const best = standing?.mine[0];
  const [jumps, setJumps] = useState(0);
  const table = useRef<HTMLDivElement | null>(null);
  // After the render that puts a search away. The first of the user's rows is their best, or its tie.
  useEffect(() => {
    if (jumps > 0) {
      table.current
        ?.querySelector("[data-mine]")
        ?.scrollIntoView?.({ block: "center" });
    }
  }, [jumps]);
  return (
    <div
      className={cn(
        "mx-auto grid w-full max-w-4xl gap-4 p-4 sm:p-6",
        best && "pb-20 sm:pb-20",
      )}
    >
      <Title contest={contest} back={back} />
      {standing && best ? (
        <section aria-label="Your result">
          <p className="text-2xl font-semibold tracking-tight">
            <span className="sr-only">Rank </span>
            {best.rankLabel} of {contest.entries.length}
          </p>
          <p className="text-muted-foreground">
            {formatPoints(best.entry.points)} points ·{" "}
            <Payout cents={standing.payoutCents} />
          </p>
          <Counts standing={standing} stacked={false} />
        </section>
      ) : null}
      {replay ? (
        <ReplaySlate
          replay={replay}
          contestId={contest.contestId}
          search={search}
        />
      ) : null}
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
      <div ref={table}>
        <StandingsTable
          contest={contest}
          username={username}
          query={query}
          markOf={markFrom(replay, username)}
        />
      </div>
      {best ? (
        <MyEntryBar
          entry={best}
          onJump={() => {
            setQuery("");
            setJumps(jumps + 1);
          }}
        />
      ) : null}
    </div>
  );
}
