import { useId } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useReplay } from "../../hooks/useReplay";
import type { LiveModel, LiveVip } from "../../lib/liveModel";
import { replayPhase, replaySpark } from "../../lib/replayRunning";
import { LINEUP_COLUMN } from "./presentation";

const WIDTH = 76;
const HEIGHT = 28;
/**
 * The live file appears a few updates into a contest, and can come back after a long gap, so Live
 * keeps asking for as long as the contest runs.
 */
const LOOK_AGAIN_MS = 5 * 60_000;

/** The way into the replay while the contest runs, on the focused VIP. No file, no row. */
export function ContestSoFar({
  model,
  vip,
  now,
}: {
  model: LiveModel;
  vip: LiveVip;
  now: number;
}) {
  const id = useId();
  const live = model.contest.state === "live";
  const { data } = useReplay(model.contest.id, {
    enabled: live,
    keepAskingMs: LOOK_AGAIN_MS,
  });
  const replay = data?.replay;
  if (!live || !replay || replayPhase(replay, now) !== "running") return null;
  const found =
    replay.vips.find((item) => item.key === vip.key) ??
    replay.vips.find((item) => item.name === vip.name);
  if (!found) return null;
  const { line, zero } = replaySpark(replay, found, WIDTH, HEIGHT);
  const search = new URLSearchParams({ vip: found.key, from: "live" });
  return (
    <Link
      to={`/my-contests/${model.contest.id}/replay?${search.toString()}`}
      className={cn(
        LINEUP_COLUMN,
        "flex min-h-[52px] items-center gap-3 border-b px-4 text-sm font-medium [--focus-offset:-2px] hover:bg-card md:px-7",
      )}
    >
      <svg
        aria-hidden="true"
        width={WIDTH}
        height={HEIGHT}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="shrink-0"
      >
        <clipPath id={`${id}-up`}>
          <rect width={WIDTH} height={zero} />
        </clipPath>
        <clipPath id={`${id}-down`}>
          <rect y={zero} width={WIDTH} height={HEIGHT - zero} />
        </clipPath>
        <line x1={0} x2={WIDTH} y1={zero} y2={zero} stroke="var(--cash-line)" />
        {(
          [
            ["up", "var(--cashing)"],
            ["down", "var(--non-cashing)"],
          ] as const
        ).map(([side, color]) => (
          <path
            key={side}
            d={line}
            clipPath={`url(#${id}-${side})`}
            fill="none"
            stroke={color}
            strokeWidth={2}
          />
        ))}
      </svg>
      <span className="min-w-0 flex-1">The contest so far</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 8 14"
        className="h-3.5 w-2 shrink-0 fill-none stroke-muted-foreground"
        strokeWidth="1.8"
      >
        <path d="m1 1 6 6-6 6" />
      </svg>
    </Link>
  );
}
