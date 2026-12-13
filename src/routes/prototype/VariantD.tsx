// PROTOTYPE (throwaway): D = B's single-line row + A's table header.
// Live status stays on the one line: after the name, a status dot plus muted
// mono clock ("18 min" left, or tip time pre-game); final rows show nothing.
import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  GameStatusDot,
  OwnCell,
  ValueIconMark,
  ValuePill,
} from "../../components/live/atoms";
import { matchupLine, shownPoints, shownValue, type MockPlayer } from "./data";
import { Num } from "./Num";

const GRID = "grid grid-cols-[1fr_4rem_3.25rem_3rem] items-center gap-2";

export function VariantD({ players }: { players: MockPlayer[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ul className="divide-y divide-border/50 overflow-hidden rounded-lg border">
      <li
        className={cn(
          GRID,
          "bg-card px-3 py-1.5 text-[10px] tracking-wider text-muted-foreground uppercase",
        )}
      >
        <span>Player</span>
        <span className="text-right">Own</span>
        <span className="text-right">Pts</span>
        <span className="text-right">Val</span>
      </li>
      {players.map((p) => (
        <li key={p.name}>
          <button
            type="button"
            onClick={() => setOpen(open === p.name ? null : p.name)}
            className={cn(GRID, "h-11 w-full px-3 text-left text-sm")}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="w-8 shrink-0 text-[11px] font-semibold text-muted-foreground">
                {p.slot}
              </span>
              <span className="truncate">{p.name}</span>
              <ValueIconMark icon={p.icon} className="text-xs" />
              {p.status === "final" ? null : (
                <span className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-muted-foreground tabular-nums">
                  <GameStatusDot status={p.status} />
                  {p.clock}
                </span>
              )}
            </span>
            <OwnCell own={p.own} />
            <Num className="text-right font-semibold">{shownPoints(p)}</Num>
            <span className="text-right">
              <ValuePill value={shownValue(p)} />
            </span>
          </button>
          {open === p.name ? (
            <div className="space-y-0.5 bg-card/60 px-3 py-2 pl-14 text-xs text-muted-foreground">
              <div>{p.stats}</div>
              <div className="flex items-center gap-1.5">
                <GameStatusDot status={p.status} />
                {matchupLine(p)}
              </div>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
