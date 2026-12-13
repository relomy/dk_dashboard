// PROTOTYPE (throwaway): G = F with labels after their values ("19.7% own  3.6 val"), "FP" for fantasy
// points, legible ownership on bright tints, ownership to one decimal, and sport/colour modes.
// Line 1: slot (golf: position), name, matchup (golf: thru) | FP. Line 2: stats (golf: to par, Today, Win) | own, val.
import { GameStatusDot, ValueIconMark } from "../../components/live/atoms";
import { cn } from "@/lib/utils";
import { classifyValueTier } from "../../lib/playerPresentation";
import { hueOf, positionHue } from "./colorG";
import { shownFp, type ColorMode, type GPlayer, type Sport } from "./dataG";
import { visibleValue } from "../../lib/livePresentation";
import { Num } from "./Num";

const TONE = {
  elite: "bg-value-great-bg text-value-great",
  strong: "bg-value-good-bg text-value-good",
  medium: "bg-value-mid-bg text-value-mid",
  low: "bg-value-poor-bg text-value-poor",
} as const;
const OWN_STEPS = ["bg-own-1", "bg-own-2", "bg-own-3", "bg-own-4", "bg-own-5"];

/** Trailing label, fixed width so the figures above and below it share a right edge. */
const Label = ({ children }: { children: string }) => (
  <span className="w-5 shrink-0 text-[10px] text-muted-foreground">
    {children}
  </span>
);

/** Like OwnCell, one decimal. From 60% (own-4, own-5) the bright amber takes the dark background token. */
function Own({ own }: { own: number }) {
  const step = OWN_STEPS[Math.min(4, Math.floor(Math.min(own, 99.99) / 20))];
  return (
    <Num
      className={cn(
        "block w-14 rounded py-0.5 text-right text-xs pr-1.5",
        step,
        own >= 60 ? "font-semibold text-background" : "text-foreground",
      )}
    >
      {`${own.toFixed(1)}%`}
    </Num>
  );
}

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

/** FLAG: hsl hue from a hash, as TeamChip does; stripe/badge colours are not real team colours. */
const hsl = (key: string, s: number, l: number) =>
  `hsl(${hueOf(key)} ${s}% ${l}%)`;

export function VariantG({
  players,
  sport,
  color,
}: {
  players: GPlayer[];
  sport: Sport;
  color: ColorMode;
}) {
  const games = [...new Set(players.map((p) => p.game))].filter(
    (g): g is string => g !== null,
  );
  return (
    <ul className="space-y-2">
      {players.map((p) => {
        const posHue = color === "position" ? positionHue(sport, p.slot) : null;
        return (
          <li
            key={p.name}
            className="relative flex h-[68px] flex-col justify-between overflow-hidden rounded-lg border bg-card px-3 py-1.5"
          >
            {color === "team" && p.team ? (
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-[3px]"
                style={{ backgroundColor: hsl(p.team, 60, 50) }}
              />
            ) : null}
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "w-8 shrink-0 truncate rounded-sm text-center text-[11px] font-semibold text-muted-foreground",
                  posHue !== null && "text-foreground",
                )}
                style={
                  posHue !== null
                    ? { backgroundColor: `hsl(${posHue} 30% 28%)` }
                    : undefined
                }
              >
                {p.slot}
              </span>
              <span className="flex min-w-0 items-center gap-1 text-sm font-medium">
                <span className="truncate">{p.name}</span>
                <ValueIconMark icon={p.icon} className="text-xs" />
              </span>
              <span className="flex shrink-0 items-center gap-1 text-[10px] whitespace-nowrap text-muted-foreground">
                {color === "game" && p.game ? (
                  <span
                    aria-hidden="true"
                    className="inline-flex size-3.5 items-center justify-center rounded-sm font-mono text-[9px] font-bold text-white"
                    style={{ backgroundColor: hsl(p.game, 55, 38) }}
                  >
                    {String.fromCharCode(65 + games.indexOf(p.game))}
                  </span>
                ) : null}
                {p.matchup}
                {p.clock ? (
                  <>
                    {p.matchup ? <span aria-hidden="true">·</span> : null}
                    <GameStatusDot status={p.status} />
                    {p.clockLabel ? <span>{p.clockLabel}</span> : null}
                    <Num>{p.clock}</Num>
                  </>
                ) : null}
              </span>
              <span className="ml-auto flex w-[4.5rem] shrink-0 items-baseline justify-end gap-1">
                <Num className="text-base leading-none font-semibold">
                  {shownFp(p)}
                </Num>
                <Label>FP</Label>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
                {p.stats}
              </span>
              <span className="flex shrink-0 items-center gap-1">
                <Own own={p.own} />
                <Label>own</Label>
                <Val
                  value={visibleValue({ gameStatus: p.status, value: p.value })}
                />
                <Label>val</Label>
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
