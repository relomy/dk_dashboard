import { cn } from "@/lib/utils";
import { formatPointsShort, formatValue } from "../../lib/format";
import {
  positionHue,
  valuePillState,
  type PositionHue,
  type ValuePillInput,
} from "../../lib/liveModel";
import { isCaptainSlot } from "../../lib/playerCard";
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

const CHIP_BOX =
  "inline-flex h-[17px] min-w-8 items-center justify-center font-mono text-[10px] leading-none font-bold";

/**
 * An outlined chip for a lineup position, one hue per position family. The Showdown Captain (CPT)
 * is neutral text inside a rainbow gradient border: a gradient wrapper with an inner card chip, so
 * the corners stay rounded and the outer box matches a normal chip.
 */
export function PositionChip({
  sport,
  position,
}: {
  sport: string;
  position: string;
}) {
  if (isCaptainSlot(position)) {
    return (
      <span
        data-variant="rainbow"
        className={cn(CHIP_BOX, "cpt-rainbow rounded-sm p-px")}
      >
        <span className="inline-flex h-full w-full items-center justify-center rounded-[3px] bg-card px-1 text-foreground">
          {position}
        </span>
      </span>
    );
  }
  const hue = positionHue(sport, position);
  return (
    <span
      data-hue={hue}
      className={cn(CHIP_BOX, "rounded-sm border px-1", HUE_CLASS[hue])}
    >
      {position}
    </span>
  );
}

/** The tint stops at own-3 so chalk never outshouts the value pill; 0% still gets own-1 so the cell reads as a box. */
const CARD_OWN_STEPS = ["bg-own-1", "bg-own-2", "bg-own-3"] as const;

function cardOwnStep(own: number): string {
  return CARD_OWN_STEPS[
    Math.min(
      CARD_OWN_STEPS.length - 1,
      Math.max(0, Math.floor(Math.min(own, 99.99) / 20)),
    )
  ];
}

/** Narrow ownership cell: "NN.N", one text colour, a capped tint. */
export function CardOwnCell({ own }: { own: number | null }) {
  return (
    <span
      className={cn(
        "inline-flex h-[21px] w-10 items-center justify-center rounded px-1 font-mono text-xs leading-none text-foreground tabular-nums",
        cardOwnStep(own ?? 0),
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
  "inline-flex h-[21px] min-w-10 items-center justify-center rounded border px-1.5 font-mono text-xs leading-none tabular-nums";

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
        className={cn(PILL_BASE, "border-border text-foreground")}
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
          ? cn("border-transparent", TIER_TONE[state.tier])
          : cn("border-dotted border-current", TIER_TEXT[state.tier]),
      )}
    >
      {text}
    </span>
  );
}
