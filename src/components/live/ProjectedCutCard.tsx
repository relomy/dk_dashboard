import { cn } from "@/lib/utils";
import { formatPct, formatToPar } from "../../lib/format";
import type { LiveProjectedCut } from "../../lib/liveModel";
import { Stat } from "./atoms";
import BehindBadge from "./BehindBadge";

/**
 * Where the cut is likely to fall: the most likely score in the Cut distribution as the headline,
 * and a bar for every score below it with that one highlighted.
 */
function ProjectedCutCard({ cut }: { cut: LiveProjectedCut }) {
  return (
    <section
      aria-labelledby="projected-cut"
      className="mb-4 max-w-md rounded-lg border bg-card p-3"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 id="projected-cut" className="text-sm font-bold">
          Projected cut
        </h2>
        {cut.behindMinutes === null ? null : (
          <BehindBadge minutes={cut.behindMinutes} />
        )}
      </div>
      <Stat
        label="Most likely"
        value={formatToPar(cut.likeliest.scoreToPar)}
        sub={`${formatPct(cut.likeliest.pct)} chance`}
      />
      <ul aria-label="Cut distribution" className="mt-3 space-y-1">
        {cut.distribution.map(({ scoreToPar, pct }) => {
          const likeliest = scoreToPar === cut.likeliest.scoreToPar;
          return (
            <li
              key={scoreToPar}
              aria-current={likeliest ? "true" : undefined}
              className={cn(
                "grid grid-cols-[2.5rem_1fr_3.5rem] items-center gap-2 font-mono text-xs tabular-nums",
                likeliest
                  ? "font-semibold text-foreground"
                  : "text-muted-foreground",
              )}
            >
              <span className="text-right">{formatToPar(scoreToPar)}</span>
              <span aria-hidden="true" className="h-2 rounded-full bg-muted">
                <span
                  className={cn(
                    "block h-full rounded-full",
                    likeliest ? "bg-primary" : "bg-muted-foreground/40",
                  )}
                  style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                />
              </span>
              <span className="text-right">{formatPct(pct)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default ProjectedCutCard;
