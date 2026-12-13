// PROTOTYPE (throwaway): three variants of one player-row design shared by
// Players / VIPs / Trains, on a dev-only route, switched via ?variant=A|B|C.
// Typography rule for all variants: numbers in mono, words (slot, names, labels) in sans.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  GameStatusDot,
  OwnCell,
  ValueIconMark,
  ValuePill,
} from "../components/live/atoms";

import type { ValueIcon } from "../lib/types";

interface MockPlayer {
  slot: string;
  name: string;
  points: number;
  own: number;
  value: number;
  icon: ValueIcon | null;
  stats: string;
  matchup: string;
}

const PLAYERS: MockPlayer[] = [
  {
    slot: "PG",
    name: "Trae Young",
    points: 25.25,
    own: 19.66,
    value: 3.6,
    icon: "ice",
    stats: "18 pts, 9 ast, 3 reb, 4 tov",
    matchup: "ATL @ BOS · Final",
  },
  {
    slot: "SG",
    name: "Coby White",
    points: 36.0,
    own: 67.24,
    value: 5.6,
    icon: null,
    stats: "24 pts, 5 reb, 6 ast, 4 3pm",
    matchup: "CHI vs MIA · Final",
  },
  {
    slot: "SF",
    name: "Myron Gardner",
    points: 15.25,
    own: 11.36,
    value: 4.9,
    icon: null,
    stats: "8 pts, 6 reb, 2 stl",
    matchup: "UTA vs DEN · Final",
  },
  {
    slot: "PF",
    name: "Anthony Davis",
    points: 41.75,
    own: 38.87,
    value: 4.5,
    icon: null,
    stats: "26 pts, 12 reb, 3 blk, 2 stl",
    matchup: "DAL @ LAL · Final",
  },
  {
    slot: "C",
    name: "Moussa Diabate",
    points: 32.0,
    own: 65.5,
    value: 5.8,
    icon: null,
    stats: "14 pts, 15 reb, 2 blk",
    matchup: "CHA vs ORL · Final",
  },
  {
    slot: "G",
    name: "Bones Hyland",
    points: 46.75,
    own: 64.62,
    value: 7.9,
    icon: null,
    stats: "27 pts, 7 ast, 6 3pm",
    matchup: "LAC @ PHX · Final",
  },
  {
    slot: "F",
    name: "LeBron James",
    points: 31.0,
    own: 56.33,
    value: 4.1,
    icon: null,
    stats: "20 pts, 8 reb, 7 ast",
    matchup: "LAL vs DAL · Final",
  },
  {
    slot: "UTIL",
    name: "Charles Bassey",
    points: 29.5,
    own: 9.61,
    value: 5.9,
    icon: null,
    stats: "12 pts, 13 reb, 3 blk",
    matchup: "SAS vs HOU · Final",
  },
];

const pts = (n: number) => n.toFixed(2);
const pct = (n: number) => `${n.toFixed(2)}%`;
const Num = ({
  children,
  className,
}: {
  children: string;
  className?: string;
}) => (
  <span className={cn("font-mono tabular-nums", className)}>{children}</span>
);

/** A: the Players-tab row (4-col grid, tap to expand) with the slot prefixed on the subline. */
function VariantA() {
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
      {PLAYERS.map((p) => (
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
                <GameStatusDot status="final" />
                <span className="font-semibold text-foreground">{p.slot}</span>
                <span>Final</span>
              </span>
            </span>
            <OwnCell own={p.own} />
            <Num className="text-right text-sm font-semibold">
              {pts(p.points)}
            </Num>
            <span className="text-right">
              <ValuePill value={p.value} />
            </span>
          </button>
          {open === p.name ? (
            <div className="space-y-0.5 bg-card/60 px-3 py-2 text-xs text-muted-foreground">
              <div>{p.stats}</div>
              <div>{p.matchup}</div>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** B: one dense line, `SLOT Name icon · own · pts [val pill]`; stats on expand. */
function VariantB() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ul className="divide-y divide-border/50 overflow-hidden rounded-lg border">
      {PLAYERS.map((p) => (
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
            <Num className="w-12 text-right font-semibold">{pts(p.points)}</Num>
            <span className="flex items-center gap-1">
              <span className="text-[10px] text-muted-foreground">val</span>
              <ValuePill value={p.value} />
            </span>
          </button>
          {open === p.name ? (
            <div className="space-y-0.5 bg-card/60 px-3 py-2 pl-14 text-xs text-muted-foreground">
              <div>{p.stats}</div>
              <div className="flex items-center gap-1.5">
                <GameStatusDot status="final" />
                {p.matchup}
              </div>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** C: fixed-height rich card; always the same three lines, every field labeled. */
function VariantC() {
  return (
    <ul className="space-y-2">
      {PLAYERS.map((p) => (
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
              {pts(p.points)}
            </Num>
            <span className="text-[10px] text-muted-foreground">pts</span>
          </span>
          <span className="truncate text-[11px] text-muted-foreground">
            {p.stats}
          </span>
          <span className="flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
            val <ValuePill value={p.value} />
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <GameStatusDot status="final" />
            Final · <Num>{pct(p.own)}</Num> own
          </span>
          <span className="truncate text-right text-[11px] text-muted-foreground">
            {p.matchup}
          </span>
        </li>
      ))}
    </ul>
  );
}

const VARIANTS = {
  A: { name: "Players row reused", Component: VariantA },
  B: { name: "One-line row", Component: VariantB },
  C: { name: "Fixed rich card", Component: VariantC },
} as const;
type Key = keyof typeof VARIANTS;
const KEYS = Object.keys(VARIANTS) as Key[];

function Switcher({
  current,
  onChange,
}: {
  current: Key;
  onChange: (key: Key) => void;
}) {
  const step = (d: number) =>
    onChange(KEYS[(KEYS.indexOf(current) + d + KEYS.length) % KEYS.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, [contenteditable]")) return;
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-foreground px-4 py-2 text-sm text-background shadow-lg">
      <button
        type="button"
        aria-label="Previous variant"
        onClick={() => step(-1)}
      >
        ←
      </button>
      <span>{`${current} (${VARIANTS[current].name})`}</span>
      <button type="button" aria-label="Next variant" onClick={() => step(1)}>
        →
      </button>
    </div>
  );
}

export default function PrototypePlayerRow() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("variant") ?? "A";
  const current: Key = raw in VARIANTS ? (raw as Key) : "A";
  const { Component } = VARIANTS[current];
  return (
    <div className="mx-auto min-h-screen max-w-[390px] bg-background p-3 pb-20 text-foreground">
      <h1 className="mb-1 text-sm font-semibold">
        Prototype: player row (final NBA lineup)
      </h1>
      <p className="mb-3 text-[11px] text-muted-foreground">
        Total <Num>{pts(PLAYERS.reduce((s, p) => s + p.points, 0))}</Num> · tap
        rows in A and B to expand
      </p>
      <Component />
      <Switcher
        current={current}
        onChange={(variant) => setParams({ variant }, { replace: true })}
      />
    </div>
  );
}
