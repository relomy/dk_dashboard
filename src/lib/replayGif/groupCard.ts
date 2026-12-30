import { stepTime } from "../replayView";
import {
  type Crossing,
  cashCount,
  crossingWords,
  finalWords,
  hasCashLine,
  inCash,
  separatedAt,
  standing,
  wholeGroup,
  wholeWords,
  type Standing,
} from "./cash";
import { rankedGroups, type GifShot } from "./plan";
import {
  BELOW_CHART,
  CAPTION_LINE,
  CARD_WIDTH,
  LINE_HEIGHT,
  PAD,
  row,
  rowHeads,
  type Scene,
} from "./scene";

// The "Everyone" GIF's own parts: the VIPs as one side, against the cash line.

const DIVIDER = 18;

const CAPTION = { size: 14, weight: 700 } as const;
const PLAY = { size: 12.5, weight: 400 } as const;

/** Before the scores part, there is nothing to count. */
function drawTitle({ replay, pen }: Scene, left: number) {
  const style = { size: 19, weight: 700 } as const;
  const rest = " vs the cash line";
  const [only, other] = replay.vips;
  const who =
    only && !other
      ? pen.fit(only.name, { ...style, max: 245 - pen.width(rest, style) })
      : `${replay.vips.length} VIPs`;
  pen.text(`${who}${rest}`, left, 90, style);
}

/** How many VIPs are in the cash, or at the end how many cashed. */
export function drawScore(scene: Scene, shot: GifShot) {
  const { replay, pen, theme, timeZone } = scene;
  const of = replay.vips.length;
  const known = replay.steps[shot.step]?.cashPoints != null;
  const count = cashCount(replay, shot.step);
  // At the end the figures speak for themselves; before it, level at the start is not "all in".
  const whole = shot.final
    ? count === of
      ? "all"
      : count === 0
        ? "none"
        : null
    : wholeGroup(replay, shot.step);
  const counting =
    shot.final || (!shot.opening && shot.step >= separatedAt(replay));
  const tone =
    !known || !counting || whole === null
      ? null
      : whole === "all"
        ? theme.cashing
        : theme.miss;
  pen.box(
    8,
    54,
    CARD_WIDTH - 16,
    58,
    10,
    tone ?? theme.raised,
    tone ? 0.16 : 1,
  );

  const right = CARD_WIDTH - PAD - 4;
  pen.text(
    shot.final ? "FINAL" : stepTime(replay, shot.step, timeZone),
    right,
    79,
    { size: 17, weight: 700, align: "right" },
  );
  const left = PAD + 4;
  const lined = hasCashLine(replay);
  if (lined && !counting) {
    drawTitle(scene, left);
    return;
  }
  pen.text("margin vs cash line", right, 100, {
    size: 11.5,
    color: theme.muted,
    align: "right",
  });
  if (!lined) {
    pen.text("No cash line", left, 92, { size: 22, weight: 700, max: 190 });
    return;
  }
  const big = { size: 30, weight: 700, color: tone ?? theme.foreground };
  if (shot.final) {
    const words = known ? finalWords(count, of) : "No cash line at the finish";
    pen.text(words, left, 93, { ...big, size: 26, max: 205 });
    return;
  }
  const used = pen.text(`${known ? count : "–"} of ${of}`, left, 94, big);
  pen.text("in the cash", left + used + 8, 94, { size: 15, weight: 700 });
}

type Lined = Pick<Scene, "replay" | "plan" | "pen">;

/** The caption for one pause, those leaving the cash first; `holds` says if it is still so. */
function said({ replay, pen }: Lined, found: Crossing) {
  const { whole } = found;
  if (whole) {
    return [
      {
        to: whole === "all" ? ("above" as const) : ("below" as const),
        lines: [wholeWords(whole, replay.vips.length)],
        holds: (step: number) => wholeGroup(replay, step) === whole,
      },
    ];
  }
  const level = (vip: number) => standing(replay, vip, found.step) === "level";
  const groups: { to: Standing; vips: number[] }[] = [
    { to: "below", vips: found.out },
    { to: "level", vips: found.into.filter(level) },
    { to: "above", vips: found.into.filter((vip) => !level(vip)) },
  ];
  return groups
    .filter(({ vips }) => vips.length > 0)
    .map(({ to, vips }) => ({
      to,
      lines: crossingWords(
        vips.map((vip) => replay.vips[vip]?.name ?? ""),
        to,
        (text) => pen.width(text, CAPTION) <= CARD_WIDTH - PAD * 2,
      ),
      holds: (step: number) =>
        vips.every((vip) => standing(replay, vip, step) === to),
    }));
}

/** The most lines any pause's caption takes. */
export const captionLines = (scene: Lined) =>
  Math.max(
    1,
    ...scene.plan.crossings.map(
      (found) =>
        said(scene, found).reduce((sum, part) => sum + part.lines.length, 0) +
        (found.play ? 1 : 0),
    ),
  );

/** Who crossed the cash line, while it is still so. */
export function crossed(scene: Scene, shot: GifShot) {
  const { plan, pen, theme, size } = scene;
  if (shot.opening || shot.final) return;
  const found = plan.crossings.find(({ step }) => step === shot.caption);
  if (!found) return;
  const colors = {
    above: theme.cashing,
    level: theme.cashLine,
    below: theme.miss,
  };
  let y = size.rowsTop - 28 - (size.belowChart - BELOW_CHART);
  const parts = said(scene, found);
  const still = parts.filter(({ holds }) => holds(shot.step));
  for (const { to, lines } of still) {
    for (const line of lines) {
      pen.text(line, PAD, y, {
        ...CAPTION,
        color: colors[to],
        max: CARD_WIDTH - PAD * 2,
      });
      y += CAPTION_LINE;
    }
  }
  // Only while the whole caption still stands.
  if (found.play && still.length === parts.length)
    pen.text(found.play, PAD, y, {
      ...PLAY,
      color: theme.muted,
      max: CARD_WIDTH - PAD * 2,
    });
}

type Listed = Pick<Scene, "replay" | "plan" | "size">;

/** The ranked rows either side of the cash line. */
function sides(scene: Listed, step: number) {
  const { replay, plan, size } = scene;
  // Without a cash line the rows stay as they last were; a VIP with no score is not in, as counted.
  let at = step;
  while (at > 0 && replay.steps[at]?.cashPoints === null) at -= 1;
  const sideOf = (vip: number) => inCash(replay, vip, at) === true;
  const rows = rankedGroups(replay, plan.groups[step] ?? [], step, null).map(
    (group) => {
      const names = size.names(group);
      const height = names.length * LINE_HEIGHT + size.pad * 2;
      return { group, names, height, in: sideOf(group[0] ?? 0), target: 0 };
    },
  );
  return [rows.filter((found) => found.in), rows.filter((found) => !found.in)];
}

/** Where each row, the divider and a side's "nobody" sit at a step. */
function placed(scene: Listed, step: number, top: number) {
  const empty = LINE_HEIGHT + scene.size.pad * 2;
  const split = hasCashLine(scene.replay);
  const [above = [], below = []] = sides(scene, step);
  let y = top;
  const place = (found: typeof above) =>
    found.map((item) => {
      item.target = y;
      y += item.height;
      return item;
    });
  if (!split) return { rows: place(below), divider: null, nobody: null, y };
  let nobody: { at: number; words: string } | null = null;
  const upper = place(above);
  if (upper.length === 0) {
    nobody = { at: y, words: "Nobody above the line" };
    y += empty;
  }
  const divider = y;
  y += DIVIDER;
  const lower = place(below);
  if (lower.length === 0) {
    nobody = { at: y, words: "Nobody below the line" };
    y += empty;
  }
  return { rows: [...upper, ...lower], divider, nobody, y };
}

/** The most the list takes at any step. */
export const listHeight = (scene: Listed) =>
  Math.max(...scene.replay.steps.map((_, step) => placed(scene, step, 0).y));

/** How strong the flash behind a row that has just crossed, and how it fades. */
const FLASH = 0.32;
const FADE = 0.7;

/**
 * Draws the list. Rows take their new places at once, so no name is ever behind another, and a
 * row that has just crossed the line flashes.
 */
export function splitList(scene: Scene) {
  const was = new Map<number, boolean>();
  const flash = new Map<number, number>();
  return (shot: GifShot) => {
    const { pen, theme, size } = scene;
    const top = size.rowsTop;
    rowHeads(scene, top);
    const { rows, divider, nobody } = placed(scene, shot.step, top);
    if (nobody)
      pen.text(nobody.words, PAD + 16, nobody.at + size.pad + 13, {
        size: 13,
        color: theme.muted,
      });
    if (divider !== null) {
      const middle = divider + DIVIDER / 2;
      const style = { size: 11, weight: 600, color: theme.cashLine } as const;
      const word = pen.text("cash line", CARD_WIDTH - PAD, middle + 4, {
        ...style,
        align: "right",
      });
      pen.rule(
        PAD,
        middle,
        CARD_WIDTH - PAD - word - 8,
        middle,
        theme.cashLine,
        1.5,
      );
    }
    for (const item of rows) {
      const vip = item.group[0] ?? 0;
      const crossedNow = (was.get(vip) ?? item.in) !== item.in;
      const strength = crossedNow ? FLASH : (flash.get(vip) ?? 0) * FADE;
      for (const member of item.group) {
        was.set(member, item.in);
        flash.set(member, strength);
      }
      if (strength > 0.04 && !shot.final)
        pen.box(
          8,
          item.target + 1,
          CARD_WIDTH - 16,
          item.height - 2,
          6,
          item.in ? theme.cashing : theme.miss,
          strength,
        );
      row(scene, shot.step, {
        group: item.group,
        names: item.names,
        at: item.target,
      });
    }
  };
}
