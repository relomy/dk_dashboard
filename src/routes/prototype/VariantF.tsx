// PROTOTYPE (throwaway): F, E plus matchup and a fixed right-hand figure column.
import {
  GameStatusDot,
  OwnCell,
  ValueIconMark,
} from "../../components/live/atoms";
import { cn } from "@/lib/utils";
import { classifyValueTier } from "../../lib/playerPresentation";
import { shownPoints, shownValue, type MockPlayer } from "./data";
import { Num } from "./Num";

const TONE = {
  elite: "bg-value-great-bg text-value-great",
  strong: "bg-value-good-bg text-value-good",
  medium: "bg-value-mid-bg text-value-mid",
  low: "bg-value-poor-bg text-value-poor",
} as const;

/** Like the ValuePill atom but always one decimal (the atom prints "3" for 3.0). */
function Val({ value }: { value: number | null }) {
  const tier = classifyValueTier(value);
  if (value === null || tier === "unknown") {
    return (
      <Num className="w-10 text-center text-xs text-muted-foreground">–</Num>
    );
  }
  return (
    <Num className={cn("w-10 rounded py-0.5 text-center text-xs", TONE[tier])}>
      {value.toFixed(1)}
    </Num>
  );
}

/** F: line 1 slot, name, matchup, clock | points; line 2 stats | own, val. */
export function VariantF({ players }: { players: MockPlayer[] }) {
  return (
    <ul className="space-y-2">
      {players.map((p) => (
        <li
          key={p.name}
          className="flex h-[68px] flex-col justify-between rounded-lg border bg-card px-3 py-1.5"
        >
          <div className="flex items-center gap-1.5">
            <span className="w-6 shrink-0 text-[11px] font-semibold text-muted-foreground">
              {p.slot}
            </span>
            <span className="flex min-w-0 items-center gap-1 text-sm font-medium">
              <span className="truncate">{p.name}</span>
              <ValueIconMark icon={p.icon} className="text-xs" />
            </span>
            <span className="flex shrink-0 items-center gap-1 text-[10px] whitespace-nowrap text-muted-foreground">
              {p.matchup}
              {p.status === "final" ? null : (
                <>
                  <span aria-hidden="true">·</span>
                  <GameStatusDot status={p.status} />
                  <Num>{p.clock ?? ""}</Num>
                </>
              )}
            </span>
            <span className="ml-auto flex w-[4.25rem] shrink-0 items-baseline justify-end gap-1">
              <Num className="text-base leading-none font-semibold">
                {shownPoints(p)}
              </Num>
              <span className="text-[10px] text-muted-foreground">pts</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
              {p.stats}
            </span>
            <span className="flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground">
              <span className="w-14">
                <OwnCell own={p.own} />
              </span>
              own <span aria-hidden="true">·</span> val
              <Val value={shownValue(p)} />
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
