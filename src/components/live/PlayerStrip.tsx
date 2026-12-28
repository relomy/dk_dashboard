import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/utils";
import {
  holdLine,
  restingSlice,
  restLine,
  sliceAt,
  sliceShare,
  sliceSpans,
  sliceTitle,
  type GameState,
  type Holding,
  type PlayerStripView,
  type Slice,
  type Span,
} from "../../lib/playerStrip";
import { OWNERSHIP_PANEL } from "./presentation";
import { useWidth } from "./useCrowdCanvas";

/** A pointer that moved less than this between down and up is a tap. */
const TAP_PX = 6;

/** Gold while a VIP has the player, grey when none does. */
const HOLDING_INK: Record<Holding, string> = {
  every: "var(--own-bar)",
  some: "color-mix(in oklab, var(--own-bar) 58%, var(--panel-bg))",
  none: "color-mix(in oklab, var(--foreground) 62%, var(--panel-bg))",
};

const GAME_INK: Record<GameState, string> = {
  done: "color-mix(in oklab, var(--foreground) 55%, var(--panel-bg))",
  playing: "var(--own-bar)",
  "to come": "color-mix(in oklab, var(--own-bar) 35%, var(--panel-bg))",
};

/** The fill rises with points; before anyone scores, the slice is solid. */
function sliceFill(slice: Slice, ink: string, track: number): string {
  if (slice.fill === null) return ink;
  const height = `${slice.fill * 100}%`;
  const rest = `color-mix(in oklab, ${ink} ${track}%, var(--panel-bg))`;
  return `linear-gradient(0deg, ${ink} ${height}, ${rest} ${height})`;
}

function Slices({
  slices,
  spans,
  lit,
  marked,
}: {
  slices: Slice[];
  spans: Span[];
  lit: ReadonlySet<string> | null;
  marked: string | null;
}) {
  return slices.map((slice, index) => {
    const { left, width } = spans[index] ?? { left: 0, width: 0 };
    const off = lit !== null && !lit.has(slice.key);
    const at = slice.key === marked;
    const ink = at ? "var(--foreground)" : HOLDING_INK[slice.holding];
    return (
      <i
        key={slice.key}
        data-testid="strip-slice"
        data-player={slice.name}
        data-holding={slice.holding}
        data-fill={slice.fill ?? undefined}
        data-marked={at || undefined}
        data-dimmed={(off && !at) || undefined}
        className={cn(
          "absolute inset-y-0 motion-safe:transition-opacity motion-safe:duration-300",
          off && !at && "opacity-[.22]",
        )}
        style={{
          left,
          // A thin slice has no room for the line between neighbours.
          width: width > 4 ? width - 2 : width,
          background: sliceFill(slice, ink, at ? 55 : 26),
        }}
      />
    );
  });
}

/** How much of the slate's ownership has finished, is playing and is still to start. */
function GamesBar({ games }: { games: PlayerStripView["games"] }) {
  if (games.length === 0) return null;
  return (
    <div data-testid="strip-games" className="mt-2.5">
      <div aria-hidden="true" className="flex h-1 gap-0.5">
        {games.map(({ state, figure }) => (
          <i
            key={state}
            className="rounded-full"
            style={{ flex: `${figure} 1 0`, background: GAME_INK[state] }}
          />
        ))}
      </div>
      <p className="mt-1.5 flex flex-wrap gap-x-3 text-[13px] leading-[18px] text-(--panel-dim)">
        {games.map(({ state, figure }) => (
          <span key={state} className="whitespace-nowrap">
            <b className="font-semibold text-foreground">{figure}%</b> {state}
          </span>
        ))}
      </p>
    </div>
  );
}

interface PlayerStripProps {
  view: PlayerStripView;
  group: Holding | null;
  onGroup: (group: Holding | null) => void;
  /** The players a filter, a search or a game leaves in; null when none is on. */
  lit: ReadonlySet<string> | null;
  /** The players the chosen game and "Still to play" leave in; null when neither is on. */
  eligible: ReadonlySet<string> | null;
  picked: string | null;
  /** Keeps a player, or lets go of the one already kept. */
  onPick: (key: string | null) => void;
  className?: string;
}

/**
 * The phone's panel leading Players: a headline naming one player, a strip of them all and the three
 * groups. The strip is one slider for the keyboard and a screen reader; the headline keeps its player.
 */
function PlayerStrip({
  view,
  group,
  onGroup,
  lit,
  eligible,
  picked,
  onPick,
  className,
}: PlayerStripProps) {
  const [field, width] = useWidth();
  // The slice under a finger or a pointer, or the one the slider has stepped to.
  const [read, setRead] = useState<string | null>(null);
  const [down, setDown] = useState<number | null>(null);
  const spans = sliceSpans(view.slices, width);
  const find = (key: string | null) =>
    view.slices.find((slice) => slice.key === key);
  const kept = find(picked);
  const named = find(read) ?? kept;
  const shown = named ?? restingSlice(view, group, eligible);
  if (!shown) return null;
  const index = view.slices.indexOf(shown);
  const line = named ? holdLine(view, shown) : restLine(view, shown);
  const toggle = (key: string) => onPick(key === picked ? null : key);

  const under = (event: PointerEvent<HTMLDivElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    return view.slices[sliceAt(spans, x)]?.key ?? null;
  };
  const release = () => {
    setDown(null);
    setRead(null);
  };
  const step = (to: number) => {
    const at = Math.min(view.slices.length - 1, Math.max(0, to));
    setRead(view.slices[at]?.key ?? null);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const moves: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowUp: index + 1,
      ArrowLeft: index - 1,
      ArrowDown: index - 1,
      Home: 0,
      End: view.slices.length - 1,
    };
    const to = moves[event.key];
    if (to !== undefined) step(to);
    else if (event.key === "Enter" || event.key === " ") toggle(shown.key);
    else if (event.key === "Escape") {
      setRead(null);
      onPick(null);
    } else return;
    event.preventDefault();
  };

  return (
    <section aria-label="Ownership" className={cn(OWNERSHIP_PANEL, className)}>
      <button
        type="button"
        aria-pressed={shown.key === picked}
        onClick={() => {
          setRead(null);
          toggle(shown.key);
        }}
        className="flex w-full items-center gap-3 text-left"
      >
        <span className="min-w-[92px] text-[42px] leading-[48px] font-bold tracking-[-0.045em] whitespace-nowrap">
          {sliceShare(shown)}
          <small className="text-[22px] font-semibold">%</small>
          <span className="sr-only"> owned</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base leading-[22px] font-semibold">
            {sliceTitle(shown)}
          </span>
          <span className="block text-[13px] leading-[18px] text-(--panel-dim)">
            {line}
          </span>
        </span>
      </button>
      <div
        ref={field}
        role="slider"
        tabIndex={0}
        aria-label="Players by ownership"
        aria-valuemin={1}
        aria-valuemax={view.slices.length}
        aria-valuenow={index + 1}
        aria-valuetext={`${sliceTitle(shown)}, ${sliceShare(shown)}% owned, ${holdLine(view, shown)}`}
        data-testid="player-strip"
        className="relative mt-2.5 h-[52px] touch-pan-y select-none"
        onKeyDown={onKeyDown}
        onBlur={() => setRead(null)}
        // A screen reader's activation is a click no pointer made.
        onClick={(event) => {
          if (event.detail === 0) toggle(shown.key);
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture?.(event.pointerId);
          setDown(event.clientX);
          setRead(under(event));
        }}
        onPointerMove={(event) => {
          if (down !== null || event.pointerType === "mouse")
            setRead(under(event));
        }}
        onPointerUp={(event) => {
          const key = under(event);
          if (down !== null && Math.abs(event.clientX - down) < TAP_PX && key)
            toggle(key);
          release();
        }}
        onPointerCancel={release}
        onPointerLeave={release}
      >
        <Slices
          slices={view.slices}
          spans={spans}
          lit={lit}
          marked={named?.key ?? null}
        />
      </div>
      <div
        role="group"
        aria-label="Filter by VIPs"
        className="-mx-1.5 mt-1 grid auto-cols-fr grid-flow-col"
      >
        {view.groups.map(({ holding, count, label }) => (
          <button
            key={holding}
            type="button"
            aria-pressed={group === holding}
            aria-label={
              label === "not showing"
                ? `${count} not showing on any VIP`
                : undefined
            }
            onClick={() => {
              setRead(null);
              onGroup(group === holding ? null : holding);
            }}
            className={cn(
              "min-h-[50px] rounded-[10px] px-1.5 py-1 text-left text-[13px] leading-[17px] motion-safe:transition-colors",
              group === holding ? "bg-foreground/10" : "text-(--panel-dim)",
            )}
          >
            <b className="flex items-center gap-1.5 text-base leading-[22px] text-foreground">
              <i
                aria-hidden="true"
                className="size-[9px] shrink-0 rounded-[3px]"
                style={{ background: HOLDING_INK[holding] }}
              />
              {count}
            </b>
            {label}
          </button>
        ))}
      </div>
      <GamesBar games={view.games} />
    </section>
  );
}

export default PlayerStrip;
