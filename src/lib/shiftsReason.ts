import { formatPoints } from "./format";
import type { CrossingPath } from "./shiftsTypes";

/** The words a crossing's reason opens with, naming its direction. */
export const REASON_LEAD: Record<CrossingPath, string> = {
  in: "Moved in",
  out: "Fell out",
  "in then out": "Moved in, then back out",
  "out then in": "Fell out, then back in",
};

export interface ReasonFigures {
  /** Absent for a VIP who did not cross. */
  path?: CrossingPath;
  /** Points scored since the starting point, negative for a correction; null when unknown. */
  scored: number | null;
  /** The cash line's move over the same span, for this VIP; null when unknown. */
  lineChange: number | null;
}

/**
 * What the VIP scored and what the line did, both since the same starting point. It states the two and claims
 * no cause; an unknown figure is left out, so the result can be empty. No full stop.
 */
export function reasonText({
  path,
  scored,
  lineChange,
}: ReasonFigures): string {
  const points =
    scored === null
      ? null
      : scored > 0
        ? `scored ${formatPoints(scored)}`
        : scored < 0
          ? `lost ${formatPoints(-scored)}`
          : "scored nothing";
  const line =
    lineChange === null
      ? null
      : lineChange > 0
        ? `the line rose ${formatPoints(lineChange)}`
        : lineChange < 0
          ? `the line fell ${formatPoints(-lineChange)}`
          : "the line held";
  if (points === null) return line === null ? "" : upperFirst(line);
  if (line === null) return upperFirst(points);
  // "but" only where the score points one way and the crossing the other.
  const against =
    scored !== null &&
    ((path === "out" && scored > 0) || (path === "in" && scored < 0));
  const joint = against ? ", but " : lineChange === 0 ? " and " : " while ";
  return `${upperFirst(points)}${joint}${line}`;
}

const upperFirst = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);
