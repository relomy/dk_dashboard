import { cn } from "@/lib/utils";
import type { PositionHue, SlotChip } from "../../lib/liveModel";

const HUE_CLASS: Record<PositionHue, string> = {
  blue: "border-pos-blue text-pos-blue",
  orange: "border-pos-orange text-pos-orange",
  lime: "border-pos-lime text-pos-lime",
  slate: "border-pos-slate text-pos-slate",
  pink: "border-pos-pink text-pos-pink",
  purple: "border-pos-purple text-pos-purple",
  teal: "border-pos-teal text-pos-teal",
  none: "border-border text-muted-foreground",
};

const CHIP_BOX =
  "inline-flex h-[19px] w-[38px] shrink-0 items-center justify-center rounded-[5px] text-[11px] leading-none font-[650] tracking-[0.01em]";

/** A figure the feed did not send: a dash that says so. */
export function Missing() {
  return (
    <span className="font-normal text-muted-foreground">
      <span aria-hidden="true">–</span>
      <span className="sr-only">unavailable</span>
    </span>
  );
}

/**
 * An outlined chip for a lineup position, one hue per position family. The Showdown Captain (CPT)
 * is neutral text with a transparent interior and a rainbow gradient 1px border, drawn by a masked
 * ::before ring so the outer box and interior match a normal chip.
 */
export function PositionChip({
  chip,
  className,
}: {
  chip: SlotChip;
  className?: string;
}) {
  if (chip.captain) {
    return (
      <span
        data-variant="rainbow"
        className={cn(CHIP_BOX, "cpt-rainbow text-foreground", className)}
      >
        {chip.label}
      </span>
    );
  }
  return (
    <span
      data-hue={chip.hue}
      className={cn(CHIP_BOX, "border", HUE_CLASS[chip.hue], className)}
    >
      {chip.label}
    </span>
  );
}
