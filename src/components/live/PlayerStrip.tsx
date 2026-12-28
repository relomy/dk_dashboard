import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/utils";
import {
  headline,
  restingSlice,
  sliceAt,
  sliceSpans,
  solidGroups,
  type GameState,
  type Holding,
  type PlayerStripView,
  type Slice,
  type Span,
} from "../../lib/playerStrip";
import { OWNERSHIP_PANEL } from "./presentation";
import { useWidth } from "./useCrowdCanvas";

/** A pointer that never moved this far from where it went down is a tap. */
const TAP_PX = 6;

/** A read or kept slice is never drawn narrower than this. */
const MARKED_PX = 3;

/** Gold while a VIP has the player, grey when none does. */
const HOLDING_INK: Record<Holding, string> = {
  every: "var(--strip-every)",
  some: "var(--strip-some)",
  none: "color-mix(in oklab, var(--foreground) 62%, var(--panel-bg))",
};

const GAME_INK: Record<GameState, string> = {
  done: "color-mix(in oklab, var(--foreground) 55%, var(--panel-bg))",
  playing: "var(--own-bar)",
  "to come": "color-mix(in oklab, var(--own-bar) 35%, var(--panel-bg))",
  // Left as empty track.
  "no status": "color-mix(in oklab, var(--foreground) 10%, var(--panel-bg))",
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
  width: room,
  lit,
  marked,
}: {
  slices: Slice[];
  spans: Span[];
  width: number;
  lit: ReadonlySet<string> | null;
  marked: string | null;
}) {
  const solid = solidGroups(slices, spans);
  return slices.map((slice, index) => {
    const span = spans[index] ?? { left: 0, width: 0 };
    const off = lit !== null && !lit.has(slice.key);
    const at = slice.key === marked;
    const ink = at ? "var(--foreground)" : HOLDING_INK[slice.holding];
    // A thin slice, or one in a group of thin slices, has no line to its neighbour.
    const flat = solid.has(slice.holding);
    const line = span.width > 4 && !flat ? 2 : 0;
    // In one even shape, whole-pixel edges: fractions leave a stray seam between two slices.
    const start = flat ? Math.round(span.left) : span.left;
    const drawn = flat
      ? Math.round(span.left + span.width) - start
      : span.width - line;
    const width = at ? Math.max(MARKED_PX, drawn) : drawn;
    const left = at ? Math.min(start, room - width) : start;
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
          at && "z-10",
          off && !at && "opacity-[.22]",
        )}
        style={{
          left,
          width,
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
  /** The players the list holds. */
  listed: ReadonlyArray<{ ownershipPct: number | null }>;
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
  listed,
  onPick,
  className,
}: PlayerStripProps) {
  const [field, width] = useWidth();
  // The slice under a finger or a pointer, or the one the slider has stepped to.
  const [read, setRead] = useState<string | null>(null);
  // Where the pointer went down, and the farthest it has been from there.
  const press = useRef<{ x: number; y: number; far: number } | null>(null);
  const spans = sliceSpans(view.slices, width);
  const find = (key: string | null) =>
    view.slices.find((slice) => slice.key === key);
  const kept = find(picked);
  const named = find(read) ?? kept;
  const resting = restingSlice(view, group, eligible);
  const shown = named ?? resting;
  const said = headline(view, named, resting, listed);
  const toggle = (key: string) => onPick(key === picked ? null : key);
  const toggleShown = () => {
    if (shown) toggle(shown.key);
  };

  const under = (event: PointerEvent<HTMLDivElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    return view.slices[sliceAt(spans, x)]?.key ?? null;
  };
  const travelled = (event: PointerEvent) => {
    const from = press.current;
    if (!from) return;
    const away = Math.hypot(event.clientX - from.x, event.clientY - from.y);
    from.far = Math.max(from.far, away);
  };
  const release = () => {
    press.current = null;
    setRead(null);
  };
  // The arrows, Home and End are the range input's own.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") toggleShown();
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
        aria-pressed={shown !== null && shown.key === picked}
        disabled={!shown}
        onClick={() => {
          setRead(null);
          toggleShown();
        }}
        className="flex w-full items-center gap-3 text-left"
      >
        <span className="min-w-[92px] text-[42px] leading-[48px] font-bold tracking-[-0.045em] whitespace-nowrap">
          {said.share.replace("%", "")}
          {said.share.endsWith("%") ? (
            <>
              <small className="text-[22px] font-semibold">%</small>
              <span className="sr-only"> owned</span>
            </>
          ) : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex gap-1 text-base leading-[22px] font-semibold whitespace-pre">
            <span className="truncate">{said.name}</span>
            {said.points ? (
              <>
                <span className="sr-only">, </span>
                <span className="shrink-0">{said.points}</span>
              </>
            ) : null}
          </span>
          <span className="block truncate text-[13px] leading-[18px] text-(--panel-dim)">
            {said.line}
          </span>
        </span>
      </button>
      <div className="relative mt-2.5">
        {/* The keyboard's and a screen reader's way through the strip. */}
        <input
          type="range"
          aria-label="Players by ownership"
          aria-valuetext={said.spoken}
          min={shown ? 1 : 0}
          max={view.slices.length}
          step={1}
          value={shown ? view.slices.indexOf(shown) + 1 : 0}
          onChange={(event) =>
            setRead(view.slices[Number(event.target.value) - 1]?.key ?? null)
          }
          onKeyDown={onKeyDown}
          onBlur={() => setRead(null)}
          // A screen reader's activation is a click no pointer made.
          onClick={(event) => {
            if (event.detail === 0) toggleShown();
          }}
          className="peer pointer-events-none absolute inset-0 m-0 size-full opacity-0"
        />
        <div
          ref={field}
          aria-hidden="true"
          data-testid="player-strip"
          className="relative h-[52px] touch-pan-y rounded-[2px] outline-offset-4 select-none peer-focus-visible:outline-2 peer-focus-visible:outline-focus"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture?.(event.pointerId);
            press.current = { x: event.clientX, y: event.clientY, far: 0 };
            setRead(under(event));
          }}
          onPointerMove={(event) => {
            travelled(event);
            if (press.current || event.pointerType === "mouse")
              setRead(under(event));
          }}
          onPointerUp={(event) => {
            travelled(event);
            const key = under(event);
            if (press.current && press.current.far < TAP_PX && key) toggle(key);
            release();
          }}
          onPointerCancel={release}
          onPointerLeave={release}
        >
          <Slices
            slices={view.slices}
            spans={spans}
            width={width}
            lit={lit}
            marked={named?.key ?? null}
          />
        </div>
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
