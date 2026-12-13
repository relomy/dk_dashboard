// PROTOTYPE (throwaway): H's value-pill state, shared by H and P.
import type { HPlayer } from "./dataH";

/** Projected value: projected final FP per $1k of salary. */
const paceValue = (p: HPlayer) =>
  p.projection === null ? null : p.projection / (p.salary / 1000);

export type Pill =
  | { kind: "hidden" }
  | { kind: "final"; value: number }
  | { kind: "pace"; value: number; tierOf: number }
  | { kind: "none"; value: number };

export function pillOf(p: HPlayer): Pill {
  if (p.status === "pre-game") return { kind: "hidden" };
  if (p.status === "final") return { kind: "final", value: p.value };
  const pace = paceValue(p);
  return pace === null
    ? { kind: "none", value: p.value }
    : { kind: "pace", value: p.value, tierOf: pace };
}
