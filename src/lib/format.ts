/** Shown in place of a value the snapshot does not provide. */
export const DASH = "—";

function formatFixed(
  value: number | null | undefined,
  decimals: number,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return DASH;
  }
  return value.toFixed(decimals);
}

/** A contest rank: "#12", or a dash when missing. */
export function formatRank(rank: number | null): string {
  return rank === null ? DASH : `#${rank}`;
}

/** Fantasy points, to 2 decimals. */
export function formatPoints(value: number | null | undefined): string {
  return formatFixed(value, 2);
}

/** Fantasy points, to 1 decimal, for scanning rows (the exact figure is {@link formatPoints}). */
export function formatPointsShort(value: number | null | undefined): string {
  return formatFixed(value, 1);
}

/** A player value, always to 1 decimal: "4.0", "2.9". */
export function formatValue(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1);
}

/** Player minutes remaining (PMR), to 1 decimal. */
export function formatPmr(value: number | null | undefined): string {
  return formatFixed(value, 1);
}

/**
 * A signed distance (to cash): "+50.25", or "−78.5" with a true minus sign. Up to 2 decimals,
 * trailing zeros trimmed; a dash when missing. Zero and values that round to zero read "+0".
 */
export function formatSigned(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return DASH;
  }
  const rounded = Math.round(value * 100) / 100;
  const text = String(Math.abs(rounded));
  return rounded < 0 ? `−${text}` : `+${text}`;
}

/** A share in percentage points, to 2 decimals with trailing zeros trimmed: "62.5%"; a dash when missing. */
export function formatPct(value: number | null): string {
  if (value === null) return DASH;
  return `${Math.round(value * 100) / 100}%`;
}

/** A share in percentage points, to 1 decimal for scanning rows: "82.2%"; a dash when missing. */
export function formatPctShort(value: number | null): string {
  if (value === null) return DASH;
  return `${(Math.round(value * 10) / 10).toFixed(1)}%`;
}

/** A golf score to par: "−11", "+3", or "E" for even; a dash when missing. */
export function formatToPar(value: number | null): string {
  if (value === null) return DASH;
  if (value === 0) return "E";
  return formatSigned(value);
}

/**
 * How long before `nowIso` the `thenIso` instant was, as "9h ago" / "3d ago" / "just now" (under a minute).
 * Null when either timestamp is unparseable. A `thenIso` after `nowIso` reads "just now".
 */
export function formatAge(thenIso: string, nowIso: string): string | null {
  const then = Date.parse(thenIso);
  const now = Date.parse(nowIso);
  if (Number.isNaN(then) || Number.isNaN(now)) return null;
  const minutes = Math.floor(Math.max(0, now - then) / 60_000);
  if (minutes < 1) return "just now";
  return `${formatSpan(minutes)} ago`;
}

/** A span of whole minutes in its largest unit, rounded down: "45m", "2h" or "3d". */
function formatSpan(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1_440) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / 1_440)}d`;
}

/** The "behind" badge's label for how far DataGolf lags the snapshot: "15m", "2h" or "1d". */
export function behindLabel(minutes: number): string {
  return formatSpan(minutes);
}

/** A duration in its largest two units, for example "3h 12m" or "45s". */
export function formatAgeValue(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return "Unknown";
  const value = Math.max(0, Math.floor(seconds));
  if (value < 60) return `${value}s`;
  if (value < 3_600) return `${Math.floor(value / 60)}m ${value % 60}s`;
  if (value < 86_400)
    return `${Math.floor(value / 3_600)}h ${Math.floor((value % 3_600) / 60)}m`;
  return `${Math.floor(value / 86_400)}d ${Math.floor((value % 86_400) / 3_600)}h`;
}
