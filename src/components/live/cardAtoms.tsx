import { cn } from "@/lib/utils";
import { formatPointsShort, formatValue } from "../../lib/format";
import {
  slotChip,
  valuePillState,
  type PositionHue,
  type ValuePillInput,
} from "../../lib/liveModel";
import { TIER_TONE } from "./tierTone";

const HUE_CLASS: Record<PositionHue, string> = {
  blue: "border-pos-blue text-pos-blue",
  orange: "border-pos-orange text-pos-orange",
  lime: "border-pos-lime text-pos-lime",
  slate: "border-pos-slate text-pos-slate",
  pink: "border-pos-pink text-pos-pink",
  purple: "border-pos-purple text-pos-purple",
  none: "border-border text-muted-foreground",
};

/** Shared height of the ownership cell and the value pill, so they line up in a row. */
const CELL_HEIGHT = "h-[21px]";

const CHIP_BOX =
  "inline-flex h-[17px] min-w-8 items-center justify-center font-mono text-[10px] leading-none font-bold";

/**
 * An outlined chip for a lineup position, one hue per position family. The Showdown Captain (CPT)
 * is neutral text with a transparent interior and a rainbow gradient 1px border, drawn by a masked
 * ::before ring so the outer box and interior match a normal chip.
 */
export function PositionChip({ sport, slot }: { sport: string; slot: string }) {
  const chip = slotChip(sport, slot);
  if (chip.captain) {
    return (
      <span
        data-variant="rainbow"
        className={cn(CHIP_BOX, "cpt-rainbow rounded-sm px-1 text-foreground")}
      >
        {chip.label}
      </span>
    );
  }
  return (
    <span
      data-hue={chip.hue}
      className={cn(CHIP_BOX, "rounded-sm border px-1", HUE_CLASS[chip.hue])}
    >
      {chip.label}
    </span>
  );
}

/** The tint stops at own-3 so chalk never outshouts the value pill; 0% still gets own-1 so the cell reads as a box. */
const CARD_OWN_STEPS = ["bg-own-1", "bg-own-2", "bg-own-3"] as const;

/** Floor to a 20-point band (capped just under 100 so 100% stays in the top band), then clamp to the steps. */
function cardOwnStep(own: number): string {
  return CARD_OWN_STEPS[
    Math.min(
      CARD_OWN_STEPS.length - 1,
      Math.max(0, Math.floor(Math.min(own, 99.99) / 20)),
    )
  ];
}

/** Ownership text: "NN.N", but values that would round to "100.0" show "100" so they fit the cell. */
function formatCardOwn(own: number): string {
  return own >= 99.95 ? "100" : formatPointsShort(own);
}

/**
 * Narrow ownership cell: "NN.N" (or "100"), one text colour, a capped tint. Missing ownership is not
 * 0%: it shows "—" in a neutral muted box (`data-own="missing"`), while 0% keeps the own-1 tint.
 */
export function CardOwnCell({ own }: { own: number | null }) {
  const box = `inline-flex ${CELL_HEIGHT} w-10 items-center justify-center rounded px-1 font-mono text-xs leading-none tabular-nums`;
  if (own === null) {
    return (
      <span
        data-own="missing"
        className={cn(box, "bg-muted text-muted-foreground")}
      >
        —
      </span>
    );
  }
  return (
    <span className={cn(box, "text-foreground", cardOwnStep(own))}>
      {formatCardOwn(own)}
    </span>
  );
}

const PILL_BASE = `inline-flex ${CELL_HEIGHT} min-w-10 items-center justify-center rounded border px-1.5 font-mono text-xs leading-none tabular-nums`;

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
          ? cn(
              "border-transparent",
              TIER_TONE[state.tier].fill,
              TIER_TONE[state.tier].text,
            )
          : cn("border-dotted border-current", TIER_TONE[state.tier].text),
      )}
    >
      {text}
    </span>
  );
}
