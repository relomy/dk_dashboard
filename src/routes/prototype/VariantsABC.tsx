// PROTOTYPE (throwaway): variants A/B/C, now status-aware for the live toggle.
import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  GameStatusDot,
  OwnCell,
  ValueIconMark,
  ValuePill,
} from "../../components/live/atoms";
import {
  matchupLine,
  pct,
  shownPoints,
  shownValue,
  type MockPlayer,
} from "./data";
import { Num } from "./Num";

interface Props {
  players: MockPlayer[];
}

/** A: the Players-tab row (4-col grid, tap to expand) with the slot prefixed on the subline. */
export function VariantA({ players }: Props) {
  const [open, setOpen] = useState<string | null>("Coby White");
  const grid = "grid grid-cols-[1fr_4rem_3.25rem_3rem] gap-2";
  return (
    <ul className="divide-y divide-border/50 overflow-hidden rounded-lg border">
      <li
        className={cn(
          grid,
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
            className={cn(grid, "w-full items-center px-3 py-2 text-left")}
          >
            <span className="min-w-0">
              <span className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
                <span className="truncate">{p.name}</span>
                <ValueIconMark icon={p.icon} className="text-xs" />
              </span>
              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <GameStatusDot status={p.status} />
                <span className="font-semibold text-foreground">{p.slot}</span>
                <span>{p.clock ?? "Final"}</span>
              </span>
            </span>
            <OwnCell own={p.own} />
            <Num className="text-right text-sm font-semibold">
              {shownPoints(p)}
            </Num>
            <span className="text-right">
              <ValuePill value={shownValue(p)} />
            </span>
          </button>
          {open === p.name ? (
            <div className="space-y-0.5 bg-card/60 px-3 py-2 text-xs text-muted-foreground">
              <div>{p.stats}</div>
              <div>{matchupLine(p)}</div>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** B: one dense line, `SLOT Name icon · own · pts [val pill]`; stats on expand. */
export function VariantB({ players }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ul className="divide-y divide-border/50 overflow-hidden rounded-lg border">
      {players.map((p) => (
        <li key={p.name}>
          <button
            type="button"
            onClick={() => setOpen(open === p.name ? null : p.name)}
            className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm"
          >
            <span className="w-9 shrink-0 text-[11px] font-semibold text-muted-foreground">
              {p.slot}
            </span>
            <span className="flex min-w-0 flex-1 items-center gap-1">
              <span className="truncate">{p.name}</span>
              <ValueIconMark icon={p.icon} className="text-xs" />
            </span>
            <Num className="text-xs text-muted-foreground">{pct(p.own)}</Num>
            <Num className="w-12 text-right font-semibold">
              {shownPoints(p)}
            </Num>
            <span className="flex items-center gap-1">
              <span className="text-[10px] text-muted-foreground">val</span>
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

/** C: fixed-height rich card; always the same three lines, every field labeled. */
export function VariantC({ players }: Props) {
  return (
    <ul className="space-y-2">
      {players.map((p) => (
        <li
          key={p.name}
          className="grid h-[88px] grid-cols-[2.25rem_1fr_auto] gap-x-3 rounded-lg border bg-card px-3 py-2"
        >
          <span className="row-span-3 self-center rounded bg-muted py-1 text-center text-xs font-semibold text-muted-foreground">
            {p.slot}
          </span>
          <span className="flex min-w-0 items-center gap-1 text-sm font-medium">
            <span className="truncate">{p.name}</span>
            <ValueIconMark icon={p.icon} className="text-xs" />
          </span>
          <span className="flex items-baseline justify-end gap-1">
            <Num className="text-lg leading-none font-semibold">
              {shownPoints(p)}
            </Num>
            <span className="text-[10px] text-muted-foreground">pts</span>
          </span>
          <span className="truncate text-[11px] text-muted-foreground">
            {p.stats}
          </span>
          <span className="flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
            val <ValuePill value={shownValue(p)} />
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <GameStatusDot status={p.status} />
            {p.clock ?? "Final"} · <Num>{pct(p.own)}</Num> own
          </span>
          <span className="truncate text-right text-[11px] text-muted-foreground">
            {p.matchup}
          </span>
        </li>
      ))}
    </ul>
  );
}
