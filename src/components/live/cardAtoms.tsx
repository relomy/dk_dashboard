import { cn } from "@/lib/utils";
import { formatPointsShort, formatValue } from "../../lib/format";
import {
  positionHue,
  valuePillState,
  type PositionHue,
  type ValuePillInput,
} from "../../lib/liveModel";
import type { ValueTier } from "../../lib/playerPresentation";

const HUE_CLASS: Record<PositionHue, string> = {
  blue: "border-pos-blue text-pos-blue",
  orange: "border-pos-orange text-pos-orange",
  lime: "border-pos-lime text-pos-lime",
  slate: "border-pos-slate text-pos-slate",
  pink: "border-pos-pink text-pos-pink",
  purple: "border-pos-purple text-pos-purple",
  none: "border-border text-muted-foreground",
};

/** An outlined chip for a lineup position, one hue per position family. */
export function PositionChip({
  sport,
  position,
}: {
  sport: string;
  position: string;
}) {
  return (
    <span
      data-hue={positionHue(sport, position)}
      className={cn(
        "inline-block min-w-8 rounded-sm border px-1 text-center font-mono text-[10px] leading-4 font-bold",
        HUE_CLASS[positionHue(sport, position)],
      )}
    >
      {position}
    </span>
  );
}

/** The tint stops at own-3 so chalk never outshouts the value pill. */
const CARD_OWN_STEPS = ["bg-own-1", "bg-own-2", "bg-own-3"] as const;

function cardOwnStep(own: number): string | undefined {
  if (own <= 0) return undefined;
  return CARD_OWN_STEPS[
    Math.min(CARD_OWN_STEPS.length - 1, Math.floor(Math.min(own, 99.99) / 20))
  ];
}

/** Narrow ownership cell: "NN.N", one text colour, a capped tint. */
export function CardOwnCell({ own }: { own: number | null }) {
  return (
    <span
      className={cn(
        "inline-block w-10 rounded px-1 py-0.5 text-right font-mono text-xs text-foreground tabular-nums",
        own === null ? undefined : cardOwnStep(own),
      )}
    >
      {own === null ? "—" : formatPointsShort(own)}
    </span>
  );
}

const TIER_TONE: Record<Exclude<ValueTier, "unknown">, string> = {
  elite: "bg-value-great-bg text-value-great",
  strong: "bg-value-good-bg text-value-good",
  medium: "bg-value-mid-bg text-value-mid",
  low: "bg-value-poor-bg text-value-poor",
};

const TIER_TEXT: Record<Exclude<ValueTier, "unknown">, string> = {
  elite: "text-value-great",
  strong: "text-value-good",
  medium: "text-value-mid",
  low: "text-value-poor",
};

const PILL_BASE =
  "inline-block min-w-10 rounded px-1.5 py-0.5 text-center font-mono text-xs tabular-nums";

/**
 * The card's value pill. Final: actual value in its tier. Live with a projection: actual value
 * coloured by the projected tier, dotted border. Live without one: outlined, no fill. Pre-game: hidden.
 */
export function CardValuePill({
  value,
  ...input
}: Omit<ValuePillInput, "value"> & { value: number | null }) {
  const state = valuePillState({ ...input, value });
  if (state.kind === "hidden") return null;
  const text = value === null ? "—" : formatValue(value);
  if (state.kind === "live-outlined" || state.tier === "unknown") {
    return (
      <span
        data-pill={state.kind}
        className={cn(PILL_BASE, "border border-border text-foreground")}
      >
        {text}
      </span>
    );
  }
  return (
    <span
      data-pill={state.kind}
      className={cn(
        PILL_BASE,
        state.kind === "final"
          ? TIER_TONE[state.tier]
          : cn("border border-dotted border-current", TIER_TEXT[state.tier]),
      )}
    >
      {text}
    </span>
  );
}
