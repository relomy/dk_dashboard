import { cn } from "@/lib/utils";
import type { SmallFigure } from "../../lib/playerList";
import type { GameStatus } from "../../lib/liveModel";
import type { Mood, Tone } from "../../lib/panel";

export const GAME_STATUS_LABEL: Record<GameStatus, string> = {
  "pre-game": "Pre-game",
  "in-progress": "In progress",
  final: "Final",
};

const VIP_COLORS = [
  "bg-vip-1",
  "bg-vip-2",
  "bg-vip-3",
  "bg-vip-4",
  "bg-vip-5",
  "bg-vip-6",
] as const;

/** A VIP's identity color, stable per VIP by VIP order (the index into `LiveModel.vips`). */
export function vipColorClass(vipIndex: number): string {
  return VIP_COLORS[vipIndex % VIP_COLORS.length];
}

/** The same color's token, for drawing on a canvas. */
export function vipColorToken(vipIndex: number): string {
  return `--vip-${(vipIndex % VIP_COLORS.length) + 1}`;
}

/** Up to two letters for a VIP avatar. */
export function vipInitials(name: string): string {
  return (
    name
      .replace(/[^a-zA-Z]/g, "")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

export function formatSalary(salary: number): string {
  return `$${Math.round(salary).toLocaleString()}`;
}

/** The centre column's full width: phones bleed out of the page padding, wider screens have none. */
export const LINEUP_COLUMN = "-mx-3 md:mx-0";

/** The colour of a margin word; level is the cash line's amber. */
export const TONE_TEXT: Record<Tone, string> = {
  cashing: "text-cashing",
  level: "text-cash-line",
  "not-cashing": "text-non-cashing",
  neutral: "",
};

/** Each mood's panel colour, also as `--panel-bg`, and the muted text that passes AA on it. */
export const PANEL_MOOD: Record<Mood, string> = {
  cashing:
    "bg-panel-cashing [--panel-bg:var(--panel-cashing)] [--panel-dim:var(--panel-dim-cashing)]",
  "not-cashing":
    "bg-panel-non-cashing [--panel-bg:var(--panel-non-cashing)] [--panel-dim:var(--panel-dim-non-cashing)]",
  neutral:
    "bg-panel-neutral [--panel-bg:var(--panel-neutral)] [--panel-dim:var(--panel-dim-neutral)]",
};

/** The two small figures' columns; narrower under 380px, so 360px fits. */
const SMALL_WIDTHS = [
  "w-[52px] max-[379px]:w-12",
  "w-[46px] max-[379px]:w-[42px]",
];

/** A small figure's column width by its place; "cpt %" needs more, or its heading touches the first's. */
export function smallWidth(figure: SmallFigure, index: number): string {
  return cn(SMALL_WIDTHS[index], figure === "cpt" && "max-[379px]:w-[46px]");
}

/** The neutral panel leading Players. On phones it hangs from the top bar, edge to edge. */
export const OWNERSHIP_PANEL = `${LINEUP_COLUMN} ${PANEL_MOOD.neutral} -mt-3 px-4 pt-4.5 pb-3.5 tabular-nums md:mt-0 md:rounded-xl md:px-7 md:pt-[22px] md:pb-[18px]`;
