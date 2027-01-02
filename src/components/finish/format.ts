import { formatPoints } from "../../lib/format";

/** A margin to 2 decimals with its sign: "+1.36", "−0.12" or "0.00". */
export function marginText(margin: number): string {
  if (margin === 0) return "0.00";
  return `${margin < 0 ? "−" : "+"}${formatPoints(Math.abs(margin))}`;
}
