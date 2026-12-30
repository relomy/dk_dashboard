import { toneOf, marginWord, type Tone } from "../panel";
import { DASH } from "../format";
import type { Replay } from "../replay";
import { marginAt } from "../replayView";
import { standing } from "./cash";
import type { Pen } from "./pen";
import { groupHead, type GifPlan, type GifShot } from "./plan";
import type { Theme } from "./theme";

// What every part of a GIF frame draws with, and the rank row both styles share.

export const CARD_WIDTH = 360;
export const PAD = 14;
/** Start times, the caption and the rows' heading, under the chart. */
export const BELOW_CHART = 64;
export const CAPTION_LINE = 16;
export const NAME_SIZE = 14;
export const LINE_HEIGHT = 17;
const RANK_RIGHT = 262;

export interface Layout {
  names: (group: number[]) => string[];
  pad: number;
  height: number;
  rowsTop: number;
  chartTop: number;
  belowChart: number;
}

export interface Scene {
  replay: Replay;
  plan: GifPlan;
  pen: Pen;
  theme: Theme;
  /** A VIP's line colour. */
  color: (vip: number) => string;
  size: Layout;
  timeZone: string;
}

export const toneColor = (theme: Theme, tone: Tone) =>
  ({
    cashing: theme.cashing,
    "not-cashing": theme.miss,
    level: theme.cashLine,
    neutral: theme.muted,
  })[tone];

export const marginTone = (margin: number | null): Tone =>
  toneOf(margin === null ? { kind: "no-score" } : { kind: "margin", margin });

export function rowHeads({ pen, theme }: Scene, top: number) {
  const head = { size: 10.5, weight: 600, color: theme.muted } as const;
  pen.text("VIPs", PAD, top - 6, head);
  pen.text("RANK", RANK_RIGHT, top - 6, { ...head, align: "right" });
  pen.text("VS CASH", CARD_WIDTH - PAD, top - 6, { ...head, align: "right" });
}

/** One lineup's row: its dot, names, rank and margin. */
export function row(
  scene: Scene,
  step: number,
  { group, names, at }: { group: number[]; names: string[]; at: number },
) {
  const { replay, plan, pen, theme, size } = scene;
  const head = groupHead(group, plan.featured);
  // A shared lineup's figures come from one of its VIPs who is scored there.
  const vip =
    [head, ...group].find((one) => standing(replay, one, step) !== null) ??
    head;
  const mine = plan.featured !== null && group.includes(plan.featured);
  const margin = replay.vips[vip]
    ? marginAt(replay, replay.vips[vip], step)
    : null;
  const rank = replay.vips[vip]?.rank[step] ?? null;
  const weight = mine ? 700 : 500;
  const base = at + size.pad + 13;
  pen.dot(
    PAD + 5,
    at + size.pad + 8,
    5,
    mine ? toneColor(theme, marginTone(margin)) : scene.color(head),
  );
  names.forEach((line, index) =>
    pen.text(line, PAD + 16, base + index * LINE_HEIGHT, {
      size: NAME_SIZE,
      weight,
    }),
  );
  pen.text(
    rank === null ? DASH : `#${rank.toLocaleString("en-US")}`,
    RANK_RIGHT,
    base,
    { size: NAME_SIZE, weight, align: "right" },
  );
  const unscored = replay.vips[vip]?.points[step] == null;
  pen.text(
    margin === null ? (unscored ? "No score" : DASH) : marginWord(margin),
    CARD_WIDTH - PAD,
    base,
    {
      size: NAME_SIZE,
      weight: 600,
      color: toneColor(theme, marginTone(margin)),
      align: "right",
    },
  );
}

/** How strong the flash behind a row that has just crossed, and how it fades. */
const FLASH = 0.32;
const FADE = 0.7;

/**
 * Flashes the row of a lineup that has just changed sides of the cash line. Call once a frame for
 * each row, before drawing it; a null side is one not known, which changes nothing.
 */
export function flasher({ pen, theme }: Pick<Scene, "pen" | "theme">) {
  const was = new Map<number, boolean>();
  const flash = new Map<number, number>();
  return (
    shot: GifShot,
    {
      group,
      height,
      at,
    }: { group: number[]; names: string[]; height: number; at: number },
    side: boolean | null,
  ) => {
    const vip = group[0] ?? 0;
    const before = was.get(vip);
    const crossed = side !== null && before !== undefined && before !== side;
    const strength = crossed ? FLASH : (flash.get(vip) ?? 0) * FADE;
    const now = side ?? before;
    for (const member of group) {
      if (now !== undefined) was.set(member, now);
      flash.set(member, strength);
    }
    if (strength > 0.04 && !shot.final)
      pen.box(
        8,
        at + 1,
        CARD_WIDTH - 16,
        height - 2,
        6,
        now ? theme.cashing : theme.miss,
        strength,
      );
  };
}
