// PROTOTYPE (throwaway): E, a polished C. Two lines, fixed 64px height, matchup dropped.
import {
  GameStatusDot,
  OwnCell,
  ValueIconMark,
  ValuePill,
} from "../../components/live/atoms";
import { shownPoints, shownValue, type MockPlayer } from "./data";
import { Num } from "./Num";

/** E: line 1 slot, name, live clock, points; line 2 stats, own tint, value. */
export function VariantE({ players }: { players: MockPlayer[] }) {
  return (
    <ul className="space-y-2">
      {players.map((p) => (
        <li
          key={p.name}
          className="flex h-16 flex-col justify-between rounded-lg border bg-card px-3 py-1.5"
        >
          <div className="flex items-center gap-2">
            <span className="w-8 shrink-0 text-[11px] font-semibold text-muted-foreground">
              {p.slot}
            </span>
            <span className="flex min-w-0 items-center gap-1 text-sm font-medium">
              <span className="truncate">{p.name}</span>
              <ValueIconMark icon={p.icon} className="text-xs" />
            </span>
            {p.status === "final" ? null : (
              <span className="flex shrink-0 items-center gap-1">
                <GameStatusDot status={p.status} />
                <Num className="text-[11px] text-muted-foreground">
                  {p.clock ?? ""}
                </Num>
              </span>
            )}
            <span className="ml-auto flex shrink-0 items-baseline gap-1">
              <Num className="text-lg leading-none font-semibold">
                {shownPoints(p)}
              </Num>
              <span className="text-[10px] text-muted-foreground">pts</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
              {p.stats}
            </span>
            <span className="w-16 shrink-0">
              <OwnCell own={p.own} />
            </span>
            <span className="flex w-[4.5rem] shrink-0 items-center justify-end gap-1 text-[10px] text-muted-foreground">
              val <ValuePill value={shownValue(p)} />
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
