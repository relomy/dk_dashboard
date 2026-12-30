import type { Replay } from "../replay";
import { marginAt, playWords } from "../replayView";

// The VIPs against the cash line: who is in the cash, who crossed, and the words for it.

/** A change counts once it has held this many steps more, or to the end. */
const CASH_STAYS = 4;

/** Where a VIP stands against the line. Level is in the cash, as the page has it. */
export type Standing = "above" | "level" | "below";

/** Null where the score or the line is unknown. */
export function standing(
  replay: Replay,
  vip: number,
  step: number,
): Standing | null {
  const found = replay.vips[vip];
  const margin = found ? marginAt(replay, found, step) : null;
  if (margin === null) return null;
  if (margin === 0) return "level";
  return margin > 0 ? "above" : "below";
}

export function inCash(replay: Replay, vip: number, step: number) {
  const found = standing(replay, vip, step);
  return found === null ? null : found !== "below";
}

export const cashCount = (replay: Replay, step: number) =>
  replay.vips.filter((_, vip) => inCash(replay, vip, step) === true).length;

export const hasCashLine = ({ steps }: Replay) =>
  steps.some(({ cashPoints }) => cashPoints !== null);

/** The first step a VIP is off the line; before it they are only level from the start. */
function offLine(replay: Replay, vip: number): number {
  const found = replay.steps.findIndex((_, step) => {
    const here = standing(replay, vip, step);
    return here !== null && here !== "level";
  });
  return found < 0 ? Infinity : found;
}

/** The step the VIPs' scores first part from a shared place on the line. */
export const separatedAt = (replay: Replay) =>
  Math.min(...replay.vips.map((_, vip) => offLine(replay, vip)));

/** Nobody or everybody, by the standings alone; undefined while any VIP's standing is unknown. */
export function noneOrAll(
  replay: Replay,
  step: number,
): "none" | "all" | null | undefined {
  const found = replay.vips.map((_, vip) => inCash(replay, vip, step));
  if (found.includes(null)) return undefined;
  if (found.every((is) => is === false)) return "none";
  return found.every((is) => is === true) ? "all" : null;
}

/** `noneOrAll` once the scores have parted. Level since the start is not yet "everybody". */
export function wholeGroup(replay: Replay, step: number) {
  if (step < separatedAt(replay)) return null;
  const whole = noneOrAll(replay, step);
  const off = () => replay.vips.every((_, vip) => offLine(replay, vip) <= step);
  return whole === "all" && !off() ? null : whole;
}

/** The VIPs, as indexes, who moved into and out of the cash around one step. */
export interface Crossing {
  step: number;
  into: number[];
  out: number[];
  /** Set where the pause is for the group reaching none or all in the cash. */
  whole?: "none" | "all";
  /** The one player behind the whole pause; unset where no one player is. */
  play?: string;
}

interface Moved {
  vip: number;
  step: number;
  into: boolean;
}

/**
 * The player every one of these VIPs crossed on, the same way, as the featured GIF would give the
 * reason for each. Undefined unless they all agree.
 */
function playBehind(replay: Replay, moved: Moved[]): string | undefined {
  const reasons = moved.map(({ vip, step, into }) => {
    const kind = into ? "into_cash" : "out_of_cash";
    return replay.vips[vip]?.turningPoints.find(
      (point) => point.step === step && point.kind === kind,
    )?.player;
  });
  const [first] = reasons;
  if (!first) return undefined;
  const agreed = reasons.every(
    (player, index) =>
      moved[index]?.into === moved[0]?.into &&
      (player?.playerKey ?? player?.name) === (first.playerKey ?? first.name) &&
      player?.gained === first.gained &&
      player?.rostered === first.rostered,
  );
  return agreed ? playWords(first) : undefined;
}

/** Where a value changes and then holds, from the one it starts at. */
function changes<T>(found: { step: number; value: T }[], from: T | undefined) {
  let current = from;
  return found.filter(({ value }, index) => {
    if (value === current) return false;
    const held = found
      .slice(index + 1, index + 1 + CASH_STAYS)
      .every((later) => later.value === value);
    if (held) current = value;
    return held;
  });
}

/** The steps with a cash line, each with what `read` finds there. */
const known = <T>(replay: Replay, read: (step: number) => T | undefined) =>
  replay.steps.flatMap(({ cashPoints }, step) => {
    const value = cashPoints === null ? undefined : read(step);
    return value === undefined ? [] : [{ step, value }];
  });

interface Move extends Moved {
  /** Steps until this VIP crosses back, or to the end. */
  stands: number;
  lasts: boolean;
}

/** One VIP's crossings, leaving out brief flickers around the line. */
function movesOf(replay: Replay, vip: number): Move[] {
  // Everyone starts level with the line, so a VIP has no side until first off it.
  const off = offLine(replay, vip);
  const sides = known(replay, (step) =>
    step < off ? undefined : (inCash(replay, vip, step) ?? undefined),
  );
  const found = changes(sides, sides[0]?.value);
  const last = replay.steps.length - 1;
  return found.map(({ step, value }, index) => ({
    vip,
    step,
    into: value,
    stands: (found[index + 1]?.step ?? last) - step,
    lasts: index === found.length - 1,
  }));
}

/** Whether any VIP stood on that side of the line at an earlier step. */
const stoodBefore = (replay: Replay, side: Standing, step: number) =>
  replay.vips.some((_, vip) =>
    replay.steps
      .slice(0, step)
      .some((_step, earlier) => standing(replay, vip, earlier) === side),
  );

/** The pauses for the group reaching none or all in the cash, the longest standing first. */
function wholeMoments(replay: Replay): Crossing[] {
  // With one VIP, their own crossing says it.
  if (replay.vips.length < 2) return [];
  const states = known(replay, (step) => wholeGroup(replay, step));
  const found = changes(states, null);
  const last = replay.steps.length - 1;
  return found
    .flatMap(({ step, value }, index) => {
      if (value === null) return [];
      // Nobody is news only after somebody was above the line, and all only after somebody was below.
      const from = value === "none" ? "above" : "below";
      if (!stoodBefore(replay, from, step)) return [];
      const next = found[index + 1]?.step;
      const movers = (into: boolean) =>
        replay.vips.flatMap((_, vip) => {
          const before = states
            .filter((other) => other.step < step)
            .at(-1)?.step;
          const moved =
            before !== undefined &&
            inCash(replay, vip, before) === !into &&
            inCash(replay, vip, step) === into;
          return moved ? [vip] : [];
        });
      const moment: Crossing = {
        step,
        into: movers(true),
        out: movers(false),
        whole: value,
      };
      const moved = [
        ...moment.into.map((vip) => ({ vip, step, into: true })),
        ...moment.out.map((vip) => ({ vip, step, into: false })),
      ];
      // "Nobody" and "all" speak of every VIP, so one play must have moved every VIP.
      if (moved.length === replay.vips.length) {
        const play = playBehind(replay, moved);
        if (play) moment.play = play;
      }
      return [
        {
          moment,
          lasts: Number(next === undefined),
          stands: (next ?? last) - step,
        },
      ];
    })
    .sort((a, b) => b.lasts - a.lasts || b.stands - a.stands)
    .map(({ moment }) => moment);
}

/**
 * Every pause worth making, the most telling first. The group reaching none or all comes before
 * any crossing; then crossings that still stand at the finish, then those moving the most VIPs,
 * then those that stood longest. Moves fewer than `gap` steps apart are one.
 */
export function crossings(replay: Replay, gap: number): Crossing[] {
  const moves = replay.vips
    .flatMap((_, vip) => movesOf(replay, vip))
    .sort((a, b) => a.step - b.step || a.vip - b.vip);
  const together: Move[][] = [];
  for (const move of moves) {
    const open = together.at(-1);
    if (open && move.step - (open[0]?.step ?? 0) < gap) open.push(move);
    else together.push([move]);
  }
  const weight = (found: Move[]) =>
    [
      Number(found.some((move) => move.lasts)),
      found.length,
      Math.max(...found.map((move) => move.stands)),
    ] as const;
  const crossed = together
    .sort((a, b) => {
      const [one, two] = [weight(a), weight(b)];
      return two[0] - one[0] || two[1] - one[1] || two[2] - one[2];
    })
    .map((found) => {
      const side = (into: boolean) =>
        found.filter((move) => move.into === into).map((move) => move.vip);
      const crossing: Crossing = {
        step: found.at(-1)?.step ?? 0,
        into: side(true),
        out: side(false),
      };
      const play = playBehind(replay, found);
      if (play) crossing.play = play;
      return crossing;
    });
  return [...wholeMoments(replay), ...crossed];
}

/** How the VIPs finished, as a group. */
export function finalWords(cashed: number, of: number): string {
  if (cashed === 0) {
    if (of === 1) return "Missed the cash";
    return of === 2 ? "Neither cashed" : `None of ${of} cashed`;
  }
  if (cashed < of) return `${cashed} of ${of} cashed`;
  if (of === 1) return "Cashed";
  return of === 2 ? "Both cashed" : `All ${of} cashed`;
}

export function wholeWords(whole: "none" | "all", of: number): string {
  if (whole === "none") return "Nobody in the cash";
  return of === 2 ? "Both in the cash" : `All ${of} in the cash`;
}

const VERBS: Record<Standing, readonly [one: string, more: string]> = {
  above: ["climbs into the cash", "climb into the cash"],
  level: ["is level with the line", "are level with the line"],
  below: ["drops out of the cash", "drop out of the cash"],
};

/**
 * "X climbs into the cash", on two lines at most; past that the names give way to a count.
 */
export function crossingWords(
  names: string[],
  to: Standing,
  fits: (text: string) => boolean,
): string[] {
  const [one, more] = VERBS[to];
  const who =
    names.length === 1
      ? `${names[0]}`
      : `${names.slice(0, -1).join(", ")} & ${names.at(-1)}`;
  const lines: string[] = [];
  for (const word of `${who} ${names.length === 1 ? one : more}`.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && fits(`${last} ${word}`))
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length <= 2 || names.length === 1) return lines;
  return [`${names.length} VIPs ${more}`];
}
