import { Play } from "lucide-react";
import { Link } from "react-router-dom";
import type { Replay } from "../../lib/replay";
import { timeLabel } from "../../lib/replayView";

/** The way into a finished contest's replay, with the hours it covers. */
export function ReplaySlate({
  replay,
  contestId,
  search,
}: {
  replay: Replay;
  contestId: string;
  search: string;
}) {
  const first = replay.steps[0];
  const last = replay.steps.at(-1);
  return (
    <Link
      to={{ pathname: `/my-contests/${contestId}/replay`, search }}
      className="flex min-h-11 items-center gap-3"
    >
      <span
        aria-hidden="true"
        className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background"
      >
        <Play className="ml-0.5 size-4 fill-current" />
      </span>
      <span>
        <span className="block text-[15px] leading-5 font-semibold">
          Replay the slate
        </span>
        {first && last ? (
          <span className="block text-[13px] leading-[18px] text-muted-foreground">
            {timeLabel(replay, first.at)} to {timeLabel(replay, last.at)}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
