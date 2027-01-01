export type LineupSlot = { label: string; locked: boolean };

const LOCKED_MARKER = "LOCKED 🔒";

/** How a locked slot reads in a lineup, in place of the producer's marker. */
export const LOCKED_LABEL = "Locked 🔒";

// The only code that knows the producer's pipe-joined lineup_signature format.
// A train that carries a structured `lineup` does not need it; this is the fallback for one that does not.
export function parseLineupSignature(
  signature: string | null | undefined,
): LineupSlot[] {
  if (!signature) {
    return [];
  }
  return signature
    .split("|")
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) =>
      part === LOCKED_MARKER
        ? { label: LOCKED_LABEL, locked: true }
        : { label: part, locked: false },
    );
}
