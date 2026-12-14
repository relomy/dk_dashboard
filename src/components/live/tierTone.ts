import type { ValueTier } from "../../lib/playerPresentation";

/** Fill and text classes per value tier, shared by the table and card value pills. */
export const TIER_TONE: Record<
  Exclude<ValueTier, "unknown">,
  { fill: string; text: string }
> = {
  elite: { fill: "bg-value-great-bg", text: "text-value-great" },
  strong: { fill: "bg-value-good-bg", text: "text-value-good" },
  medium: { fill: "bg-value-mid-bg", text: "text-value-mid" },
  low: { fill: "bg-value-poor-bg", text: "text-value-poor" },
};
