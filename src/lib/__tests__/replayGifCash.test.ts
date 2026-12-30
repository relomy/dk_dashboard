// @vitest-environment node
import { describe, expect, it } from "vitest";
import { replayCard } from "../replayGif/card";
import { crossings, crossingWords } from "../replayGif/cash";
import { canvasPen, type CardContext } from "../replayGif/pen";
import { gifPlan } from "../replayGif/plan";
import { THEME } from "../replayGif/theme";
import type { Replay } from "../replay";
import { against, dropped, reason } from "./replayGifKit";

/** Above the line, except between the two steps. */
const dip = (from: number, to: number) => (step: number) =>
  step >= from && step < to ? 90 : 110;

interface Box {
  y: number;
  color: string;
  alpha: number;
}

/** Draws one frame at a time, giving back its text and its boxes. */
function frames(found: Replay, featured: number | null = null) {
  let texts: { text: string; x: number; y: number }[] = [];
  let boxes: Box[] = [];
  const stack: number[] = [];
  const known: Record<string | symbol, unknown> = {
    fillStyle: "",
    globalAlpha: 1,
    measureText: (text: string) => ({ width: text.length * 7 }),
    save: () => void stack.push(Number(known.globalAlpha)),
    restore: () => void (known.globalAlpha = stack.pop() ?? 1),
    fillText: (text: string, x: number, y: number) =>
      void texts.push({ text, x, y }),
    roundRect: (_x: number, y: number) =>
      void boxes.push({
        y,
        color: String(known.fillStyle),
        alpha: Number(known.globalAlpha),
      }),
  };
  const context = new Proxy(known as CardContext & typeof known, {
    get: (target, name) => target[name] ?? (() => {}),
  });
  const pen = canvasPen(context, "Test");
  const plan = gifPlan(found, featured);
  const draw = replayCard(found, plan, "UTC", pen).painter(pen);
  return (step: number, caption: number | null = null) => {
    texts = [];
    boxes = [];
    draw({ step, caption, opening: false, final: false, delayMs: 60 }, true);
    const said = texts.map(({ text }) => text);
    return {
      said,
      at: (words: string) => texts.find(({ text }) => text === words)?.y ?? 0,
      // The score's box starts at 54; the rows' flashes are the only faint boxes below it.
      score: boxes.find(({ y }) => y === 54),
      flashes: boxes.filter(({ y, alpha }) => y > 54 && alpha < 1),
    };
  };
}

const wholes = (found: Replay) =>
  crossings(found, 4).flatMap(({ step, whole }) =>
    whole ? [{ step, whole }] : [],
  );

describe("the player behind a pause", () => {
  it.each([
    ["gained differently", { gained: 4 }],
    ["was missed by one of them", { rostered: false }],
  ])("is not named where they %s", (_, over) => {
    const found = dropped("Ari Alder", "Ari Alder");
    const player = found.vips[1]?.turningPoints[0]?.player;
    if (player) Object.assign(player, over);
    expect(gifPlan(found, null).crossings).toEqual([
      { step: 10, into: [], out: [0, 1] },
    ]);
  });
});

describe("which pauses come first", () => {
  /** Both VIPs out from step 5 to `to`; one of them out again from `again`. */
  const outAndBack = (to: number, again: number) =>
    against([dip(5, to), (step) => (step >= again ? 90 : dip(5, to)(step))]);

  it("puts, of none and all, one still standing before one that stood longer", () => {
    expect(wholes(outAndBack(20, 99)).map(({ whole }) => whole)).toEqual([
      "all",
      "none",
    ]);
  });

  it("puts, of none and all, the longer standing before the earlier", () => {
    expect(wholes(outAndBack(10, 25)).map(({ whole }) => whole)).toEqual([
      "all",
      "none",
    ]);
  });

  it("puts crossings that stand first, then those moving most", () => {
    const found = against([
      dip(4, 24),
      dip(4, 24),
      dip(16, 99),
      () => 120,
      () => 80,
    ]);
    expect(crossings(found, 4).map(({ step }) => step)).toEqual([24, 16, 4]);
  });

  it("puts, of like crossings, those that stood longest first", () => {
    const found = against([dip(4, 10), dip(14, 24), () => 120, () => 80]);
    expect(crossings(found, 4).map(({ step }) => step)).toEqual([
      10, 24, 14, 4,
    ]);
  });
});

describe("nobody and everybody", () => {
  it("is no news before anybody was on the other side", () => {
    const fromLevel = (to: number) => (step: number) => (step < 1 ? 100 : to);
    expect(wholes(against([fromLevel(90), fromLevel(90)]))).toEqual([]);
    expect(wholes(against([fromLevel(110), fromLevel(110)]))).toEqual([]);
  });

  it("is unknown while any VIP is unscored", () => {
    const found = against([dip(0, 99), dip(0, 99)]);
    const unscored = found.vips[1];
    if (unscored) unscored.points = unscored.points.map(() => null);
    expect(wholes(found)).toEqual([]);
    const shot = frames(found)(10);
    expect(shot.said).toContain("– of 2");
    expect(shot.said).not.toContain("0 of 2");
    expect(shot.score).toMatchObject({ color: THEME.raised });
  });

  it("colours the score green for all and red for none", () => {
    const draw = frames(against([dip(5, 10), dip(5, 10)]));
    expect(draw(7).score).toMatchObject({ color: THEME.miss, alpha: 0.16 });
    expect(draw(12).score).toMatchObject({ color: THEME.cashing, alpha: 0.16 });
    const split = frames(against([dip(5, 10), () => 110]));
    expect(split(7).score).toMatchObject({ color: THEME.raised, alpha: 1 });
  });
});

describe("a caption", () => {
  it("goes, with its player, once it is no longer so", () => {
    const found = dropped("Ari Alder", "Ari Alder");
    const back = found.vips[1];
    if (back) back.points = back.points.map((_, step) => dip(10, 16)(step));
    const draw = frames(found);
    const words = "vip_1 & vip_2 drop out of the cash";
    expect(draw(12, 10).said).toEqual(
      expect.arrayContaining([words, "Ari Alder +2.30"]),
    );
    const later = draw(18, 10).said;
    expect(later).not.toContain(words);
    expect(later).not.toContain("Ari Alder +2.30");
  });

  it("loses its player once any part of it is no longer so", () => {
    const found = against([
      (step) => (step < 10 ? 90 : step < 16 ? 100 : 90),
      (step) => (step < 10 ? 90 : 110),
      () => 80,
    ]);
    for (const mover of found.vips.slice(0, 2))
      mover.turningPoints = [reason(10, "Ari Alder", { into: true })];
    const draw = frames(found);
    expect(draw(12, 10).said).toContain("Ari Alder +2.30");
    const later = draw(18, 10).said;
    expect(later).toContain("vip_2 climbs into the cash");
    expect(later).not.toContain("vip_1 is level with the line");
    expect(later).not.toContain("Ari Alder +2.30");
  });

  it("counts the VIPs where their names run past two lines", () => {
    const names = ["ada", "bo", "cy", "di", "ed"];
    expect(crossingWords(names, "above", (text) => text.length < 16)).toEqual([
      "5 VIPs climb into the cash",
    ]);
  });
});

describe("the list", () => {
  it.each([
    ["everyone", null],
    ["a featured VIP", 0],
  ])("flashes a row of %s that crosses, and fades it", (_, featured) => {
    const draw = frames(against([dip(10, 99), () => 120]), featured);
    expect(draw(9).flashes).toEqual([]);
    expect(draw(10).flashes).toEqual([
      expect.objectContaining({ color: THEME.miss, alpha: 0.32 }),
    ]);
    expect(draw(11).flashes[0]?.alpha).toBeCloseTo(0.32 * 0.7);
  });

  it.each([
    ["everyone", null],
    ["a featured VIP", 0],
  ])("keeps the sides of %s across a missing cash line", (_, featured) => {
    const found = against([() => 110, () => 90]);
    const missing = found.steps[12];
    if (missing) missing.cashPoints = null;
    const draw = frames(found, featured);
    draw(11);
    const shot = draw(12);
    expect(shot.flashes).toEqual([]);
    if (featured === null)
      expect(shot.at("vip_1")).toBeLessThan(shot.at("cash line"));
  });

  it("draws no divider until there has been a cash line", () => {
    const found = against([() => 110, () => 90]);
    for (const step of found.steps.slice(0, 8)) step.cashPoints = null;
    const draw = frames(found);
    const early = draw(3);
    expect(early.said).not.toContain("cash line");
    expect(early.said).not.toContain("Nobody above the line");
    const lined = draw(8);
    expect(lined.said).toContain("cash line");
    expect(lined.flashes).toEqual([]);
  });

  it("places a shared lineup by one of its VIPs who is scored", () => {
    const found = against([() => 110, () => 110, () => 90]);
    const [unscored, scored] = found.vips;
    if (unscored && scored) {
      unscored.points = unscored.points.map(() => null);
      scored.lineups = unscored.lineups;
    }
    const shot = frames(found)(10);
    expect(shot.at("vip_1 & vip_2")).toBeLessThan(shot.at("cash line"));
    expect(shot.said).toContain("+10.00");
    expect(shot.said).not.toContain("No score");
  });
});
