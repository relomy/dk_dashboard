import { signedMargin } from "../../lib/panel";

/** A margin to 2 decimals with its sign: "+1.36" or "−0.12", and "0.00" on the line. */
export function marginText(margin: number): string {
  return margin === 0 ? "0.00" : signedMargin(margin);
}
