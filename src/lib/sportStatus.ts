import type { SportStatus } from "./types";

export const statusLabel: Record<SportStatus, string> = {
  ok: "Fresh",
  stale: "Stale",
  error: "Error",
};

/**
 * A data Status's color as Tailwind classes, from the `status-*` tokens: a Status reports on the
 * system, so it never borrows a contest's meaning colors. `dot` fills a marker, `badge` tints a
 * pill, `border` outlines a tile and `accentBorder` colors a left border.
 */
export const statusTone: Record<
  SportStatus,
  { dot: string; badge: string; border: string; accentBorder: string }
> = {
  ok: {
    dot: "bg-status-fresh",
    badge: "bg-status-fresh/15 text-status-fresh",
    border: "border-status-fresh/40",
    accentBorder: "border-l-status-fresh",
  },
  stale: {
    dot: "bg-status-stale",
    badge: "bg-status-stale/15 text-status-stale",
    border: "border-status-stale/40",
    accentBorder: "border-l-status-stale",
  },
  error: {
    dot: "bg-status-error",
    badge: "bg-status-error/15 text-status-error",
    border: "border-status-error/40",
    accentBorder: "border-l-status-error",
  },
};
