import { expect, it } from "vitest";
import { replayCard } from "../replayGif/card";
import { canvasPen, type CardContext } from "../replayGif/pen";
import { gifPlan } from "../replayGif/plan";
import { replayChart } from "../replayChart";
import type { Replay } from "../replay";
import { replay, vip } from "./replayTestKit";

const STEPS = 30;
const NOW = 15;
/** The plot's width on the card. */
const WIDTH = 298;

const each = <T>(value: (step: number) => T) =>
  Array.from({ length: STEPS }, (_, step) => value(step));

/** Two lineups swinging about the cash line; after `NOW` they move `later` times as far. */
function swinging(later: number): Replay {
  const points = (offset: number) =>
    each(
      (step) => 100 + (((step + offset) % 7) - 3) * (step > NOW ? later : 1),
    );
  const holding = (playerKey: string) => [
    { fromStep: 0, slots: [{ slot: "FLEX", playerKey, multiplier: 1 }] },
  ];
  return replay({
    steps: each((step) => ({
      at: new Date(Date.UTC(2026, 11, 20, 18, step * 5)).toISOString(),
      cashPoints: 100,
      gapBefore: false,
    })),
    vips: [
      vip({ points: points(0), rank: each(() => 1), lineups: holding("a") }),
      vip({
        key: "v2",
        name: "juniper_fox",
        points: points(3),
        rank: each(() => 2),
        lineups: holding("b"),
      }),
    ],
  });
}

/** Everything drawn on the frame at `NOW`, with a turning point's ring either side of it. */
function frame(found: Replay, featured: number | null) {
  const calls: [string, ...unknown[]][] = [];
  const known: Record<string | symbol, unknown> = {
    measureText: (text: string) => ({ width: text.length * 7 }),
  };
  const context = new Proxy(known as CardContext & typeof known, {
    get: (target, name) =>
      target[name] ??
      ((...args: unknown[]) => calls.push([String(name), ...args])),
  });
  const plan = { ...gifPlan(swinging(1), featured), holds: [5, 25] };
  const pen = canvasPen(context, "Test");
  const draw = replayCard(found, plan, "UTC", pen).painter(pen);
  calls.length = 0;
  draw(
    { step: NOW, caption: null, opening: false, final: false, delayMs: 60 },
    true,
  );
  return calls;
}

it.each([
  // The list's divider, under the chart, is the other rule that runs this far.
  ["everyone", null, [WIDTH + 34, 275]],
  ["a featured VIP", 0, [WIDTH + 34]],
])(
  "draws no line, ring or fill past the cursor for %s",
  (_, featured, rules) => {
    const found = swinging(1);
    const cursor = replayChart(found, WIDTH, 100).xs[NOW] ?? 0;
    const past = frame(found, featured)
      .filter(([name]) => ["moveTo", "lineTo", "arc"].includes(name))
      .map(([, x]) => Number(x))
      .filter((x) => x > cursor + 0.01);
    // Only the cash line runs on, out to its name.
    expect(past).toEqual(rules);
  },
);

it.each([
  ["everyone", null],
  ["a featured VIP", 0],
])("scales %s by nothing that happens later", (_, featured) => {
  expect(frame(swinging(20), featured)).toEqual(frame(swinging(1), featured));
});
