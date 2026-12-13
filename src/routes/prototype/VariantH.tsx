// PROTOTYPE (throwaway): H = F's two-line card with G's fixes, plus always-on outlined position chips, a
// narrow single-colour ownership cell, tap-to-expand third line (salary, projection), width priority
// (matchup shortens, then name truncates; clock stays) and pace-coloured value in live games.
import { useLayoutEffect, useRef, useState } from "react";
import { GameStatusDot, ValueIconMark } from "../../components/live/atoms";
import { cn } from "@/lib/utils";
import { classifyValueTier } from "../../lib/playerPresentation";
import { chipClass, ownStep } from "./colorH";
import { shownFp, type Sport } from "./dataG";
import type { HPlayer } from "./dataH";
import { Num } from "./Num";

const TONE = {
  elite: "bg-value-great-bg text-value-great",
  strong: "bg-value-good-bg text-value-good",
  medium: "bg-value-mid-bg text-value-mid",
  low: "bg-value-poor-bg text-value-poor",
  unknown: "bg-muted text-muted-foreground",
} as const;

/** Projected value: projected final FP per $1k of salary. */
const paceValue = (p: HPlayer) =>
  p.projection === null ? null : p.projection / (p.salary / 1000);

type Pill =
  | { kind: "hidden" }
  | { kind: "final"; value: number }
  | { kind: "pace"; value: number; tierOf: number }
  | { kind: "none"; value: number };

function pillOf(p: HPlayer): Pill {
  if (p.status === "pre-game") return { kind: "hidden" };
  if (p.status === "final") return { kind: "final", value: p.value };
  const pace = paceValue(p);
  return pace === null
    ? { kind: "none", value: p.value }
    : { kind: "pace", value: p.value, tierOf: pace };
}

/** Pace pill: dotted border marks it as coloured by projection, not by what has happened. */
function ValPill({ pill }: { pill: Pill }) {
  const base = "w-10 rounded border py-0.5 text-center text-xs";
  if (pill.kind === "hidden") {
    return (
      <Num className="w-10 text-center text-xs text-muted-foreground">–</Num>
    );
  }
  const tone =
    pill.kind === "none"
      ? "bg-transparent text-muted-foreground"
      : TONE[
          classifyValueTier(pill.kind === "pace" ? pill.tierOf : pill.value)
        ];
  return (
    <Num
      className={cn(
        base,
        tone,
        pill.kind === "pace"
          ? "border-dotted border-current/70"
          : pill.kind === "none"
            ? "border-muted-foreground/50"
            : "border-transparent",
      )}
    >
      {pill.value.toFixed(1)}
    </Num>
  );
}

const Label = ({ children }: { children: string }) => (
  <span className="w-5 shrink-0 text-[10px] text-muted-foreground">
    {children}
  </span>
);

/** One colour at every percentage; only the (capped) tint changes. Sized for "00.0%". */
function Own({ own }: { own: number }) {
  return (
    <Num
      className={cn(
        "block w-11 rounded px-1 py-0.5 text-right text-xs text-foreground",
        ownStep(own),
      )}
    >
      {`${own.toFixed(1)}%`}
    </Num>
  );
}

/** "DAL @ LAL" -> "@LAL"; "CHI vs MIA" -> "vs MIA". */
const shortMatchup = (m: string) => m.replace(/^\S+ /, "").replace("@ ", "@");

/**
 * Width priority: the matchup shortens when the full one would make the name truncate. The clock is
 * shrink-0 and the name is the only flexible item, so the name truncates last and nothing collides.
 */
function useShortMatchup(hasMatchup: boolean) {
  const [short, setShort] = useState(false);
  const row = useRef<HTMLLIElement>(null);
  const name = useRef<HTMLSpanElement>(null);
  const shown = useRef<HTMLSpanElement>(null);
  const full = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!hasMatchup) return;
    const measure = () => {
      const n = name.current;
      if (!n || !shown.current || !full.current) return;
      const extra =
        full.current.getBoundingClientRect().width -
        shown.current.getBoundingClientRect().width;
      setShort(n.clientWidth - n.scrollWidth - extra < 0);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (row.current) ro.observe(row.current);
    return () => ro.disconnect();
  }, [hasMatchup]);
  return { short, row, name, shown, full };
}

const money = (n: number) => `$${n.toLocaleString("en-US")}`;

/** Third line: salary, then projection / value figures that fit the card's state. */
function Detail({ p, pill }: { p: HPlayer; pill: Pill }) {
  const sep = <span aria-hidden="true">·</span>;
  const proj =
    p.projection === null ? null : (
      <>
        {sep}
        <span>
          proj <Num className="inline">{p.projection.toFixed(1)}</Num>
        </span>
      </>
    );
  let tail: React.ReactNode = null;
  if (pill.kind === "final") {
    tail = (
      <>
        {proj}
        {sep}
        <span>
          <Num className="inline">{pill.value.toFixed(1)}</Num> FP/$1k
        </span>
      </>
    );
  } else if (pill.kind === "pace" || pill.kind === "none") {
    tail = (
      <>
        {sep}
        <span>
          <Num className="inline">{pill.value.toFixed(1)}</Num> now
        </span>
        {pill.kind === "pace" ? (
          <>
            {sep}
            <span>
              on pace <Num className="inline">{pill.tierOf.toFixed(1)}</Num>
            </span>
          </>
        ) : null}
      </>
    );
  } else {
    tail = proj;
  }
  return (
    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
      <Num className="text-foreground">{money(p.salary)}</Num>
      {tail}
    </div>
  );
}

function Card({
  p,
  sport,
  open,
  onToggle,
}: {
  p: HPlayer;
  sport: Sport;
  open: boolean;
  onToggle: () => void;
}) {
  const { short, row, name, shown, full } = useShortMatchup(p.matchup !== "");
  const chip = chipClass(sport, p.slot);
  const pill = pillOf(p);
  return (
    <li ref={row} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={cn(
          "flex w-full flex-col justify-between rounded-lg border bg-card px-3 py-1.5 text-left",
          open ? "h-[92px]" : "h-[68px]",
        )}
      >
        <div className="flex w-full items-center gap-1.5">
          <span
            className={cn(
              "w-9 shrink-0 truncate rounded-sm border text-center text-[11px] font-semibold",
              chip ?? "border-transparent text-muted-foreground",
            )}
          >
            {p.slot}
          </span>
          <span className="flex min-w-0 items-center gap-1 text-sm font-medium">
            <span ref={name} className="truncate">
              {p.name}
            </span>
            <ValueIconMark icon={p.icon} className="text-xs" />
          </span>
          <span className="flex shrink-0 items-center gap-1 text-[10px] whitespace-nowrap text-muted-foreground">
            {p.matchup ? (
              <span ref={shown}>
                {short ? shortMatchup(p.matchup) : p.matchup}
              </span>
            ) : null}
            {p.clock ? (
              <>
                {p.matchup ? <span aria-hidden="true">·</span> : null}
                <GameStatusDot status={p.status} />
                {p.clockLabel ? <span>{p.clockLabel}</span> : null}
                <Num>{p.clock}</Num>
              </>
            ) : null}
          </span>
          <span className="ml-auto flex min-w-[4.5rem] shrink-0 items-baseline justify-end gap-1">
            <Num className="text-base leading-none font-semibold">
              {shownFp(p)}
            </Num>
            <Label>FP</Label>
          </span>
        </div>
        <div className="flex w-full items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
            {p.stats}
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <Own own={p.own} />
            <Label>own</Label>
            <ValPill pill={pill} />
            <Label>val</Label>
          </span>
        </div>
        {open ? <Detail p={p} pill={pill} /> : null}
      </button>
      {p.matchup ? (
        <span
          ref={full}
          aria-hidden="true"
          className="pointer-events-none invisible absolute text-[10px] whitespace-nowrap"
        >
          {p.matchup}
        </span>
      ) : null}
    </li>
  );
}

export function VariantH({
  players,
  sport,
}: {
  players: HPlayer[];
  sport: Sport;
}) {
  const [openName, setOpenName] = useState<string | null>(null);
  return (
    <ul className="space-y-2">
      {players.map((p) => (
        <Card
          key={p.name}
          p={p}
          sport={sport}
          open={openName === p.name}
          onToggle={() => setOpenName(openName === p.name ? null : p.name)}
        />
      ))}
    </ul>
  );
}
