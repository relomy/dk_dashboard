// @vitest-environment node
import { expect, it } from "vitest";
import {
  createEncoder,
  renderReplayGif,
  type CardContext,
  type GifEncoder,
} from "../replayGif";
import { gifPlan } from "../replayGif/plan";
import { THEME } from "../replayGif/theme";
import type { Replay } from "../replay";
import { replay, vip } from "./replayTestKit";

/** A 2D context that writes down the text drawn on it. Every character is 7 wide. */
function recording(said: string[]): CardContext {
  const calls: Record<string | symbol, unknown> = {
    measureText: (text: string) => ({ width: text.length * 7 }),
    fillText: (text: string) => said.push(text),
    getImageData: (_x: number, _y: number, width: number, height: number) => ({
      data: new Uint8ClampedArray(width * height * 4),
    }),
  };
  // Anything else is a call that draws, or a property it sets.
  return new Proxy(calls as CardContext & typeof calls, {
    get: (target, name) => target[name] ?? (() => {}),
  });
}

const shared = replay({
  vips: [vip(), vip({ key: "v2", name: "juniper_fox" })],
});

async function render(
  featuredKey: string | null,
  timeZone = "UTC",
  found: Replay = shared,
  onProgress?: (done: number) => void,
  signal?: AbortSignal,
) {
  const said: string[] = [];
  const delays: number[] = [];
  const sizes: [number, number][] = [];
  const encoder: GifEncoder = {
    palette: () => {},
    frame: (_pixels, _width, _height, delayMs) => {
      delays.push(delayMs);
    },
    end: () => new Uint8Array([71, 73, 70]),
  };
  const bytes = await renderReplayGif(
    found,
    { featuredKey, timeZone },
    {
      createCanvas: (width, height) => {
        sizes.push([width, height]);
        const context = recording(said);
        return { getContext: () => context };
      },
      fontFamily: "Test",
      encoder,
      onProgress,
      signal,
    },
  );
  return { said, delays, sizes, bytes };
}

it("draws with no page, on the caller's canvas", async () => {
  expect(typeof document).toBe("undefined");
  const { said, delays, sizes, bytes } = await render(null);
  expect([...bytes]).toEqual([71, 73, 70]);
  expect(delays.reduce((sum, delay) => sum + delay, 0)).toBe(13_000);
  expect(sizes.at(-1)).toEqual([720, 960]);
  expect(said).toContain("Test Double Up");
  expect(said).toContain("FINAL");
  // Two VIPs with one lineup share a row that names both.
  expect(said).toContain("maple_run & juniper_fox");
});

it("features the VIP asked for", async () => {
  const { said } = await render("v2");
  expect(said).toContain("juniper_fox");
  expect(said).toContain("Final, cashed");
});

it("shows times in the zone asked for", async () => {
  expect((await render(null, "America/New_York")).said).toContain(
    "1:00 PM to 1:45 PM",
  );
  expect((await render(null, "America/Chicago")).said).toContain(
    "12:00 PM to 12:45 PM",
  );
});

it("stops when cancelled", async () => {
  const controller = new AbortController();
  controller.abort();
  await expect(
    renderReplayGif(
      shared,
      { featuredKey: null, timeZone: "UTC" },
      {
        createCanvas: () => ({ getContext: () => recording([]) }),
        fontFamily: "Test",
        signal: controller.signal,
        encoder: {
          palette: () => {},
          frame: () => {},
          end: () => new Uint8Array(),
        },
      },
    ),
  ).rejects.toThrow(/abort/i);
});

/** Two lineups, the lead passing from one to the other at step 10 and staying there. */
function overtaken(): Replay {
  const steps = 30;
  const each = <T>(value: (step: number) => T) =>
    Array.from({ length: steps }, (_, step) => value(step));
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
      vip({
        points: each(() => 110),
        rank: each((step) => (step < 10 ? 1 : 5)),
        lineups: holding("a"),
      }),
      vip({
        key: "v2",
        name: "juniper_fox",
        points: each((step) => (step < 10 ? 105 : 120)),
        rank: each((step) => (step < 10 ? 2 : 1)),
        lineups: holding("b"),
      }),
    ],
  });
}

/** Four VIPs, one lineup each, on the line at 100; `points` says where each stands. */
function against(points: ((step: number) => number)[]): Replay {
  const steps = 30;
  const each = <T>(value: (step: number) => T) =>
    Array.from({ length: steps }, (_, step) => value(step));
  return replay({
    steps: each((step) => ({
      at: new Date(Date.UTC(2026, 11, 20, 18, step * 5)).toISOString(),
      cashPoints: 100,
      gapBefore: false,
    })),
    vips: points.map((at, index) =>
      vip({
        key: `v${index + 1}`,
        name: `vip_${index + 1}`,
        points: each(at),
        rank: each(() => index + 1),
        lineups: [
          {
            fromStep: 0,
            slots: [{ slot: "FLEX", playerKey: `p${index}`, multiplier: 1 }],
          },
        ],
      }),
    ),
  });
}

it("pauses on crossings of the cash line and says who crossed", async () => {
  const found = against([
    (step) => (step < 10 ? 110 : 90),
    (step) => (step < 20 ? 90 : 110),
    () => 120,
  ]);
  expect(gifPlan(found, null).crossings).toEqual([
    { step: 10, into: [], out: [0] },
    { step: 20, into: [1], out: [] },
  ]);
  const { said } = await render(null, "UTC", found);
  expect(said).toContain("vip_1 drops out of the cash");
  expect(said).toContain("vip_2 climbs into the cash");
  expect(said).toContain("2 of 3");
  expect(said).toContain("in the cash");
  expect(said).toContain("2 of 3 cashed");
});

it("says a VIP who only gets level is level, and counts them in", async () => {
  const found = against([
    (step) => (step < 10 ? 90 : 100),
    () => 120,
    () => 80,
  ]);
  const { said } = await render(null, "UTC", found);
  expect(said).toContain("vip_1 is level with the line");
  expect(said.join(" ")).not.toContain("climb");
  expect(said).toContain("2 of 3 cashed");
});

it("counts nothing until the scores part", async () => {
  const found = against([
    (step) => (step < 6 ? 100 : 110),
    (step) => (step < 12 ? 100 : 90),
  ]);
  const { said } = await render(null, "UTC", found);
  expect(said).toContain("2 VIPs vs the cash line");
  expect(said.indexOf("2 VIPs vs the cash line")).toBeLessThan(
    said.indexOf("2 of 2"),
  );
  // One level from the start is in the cash, but that is not yet both of them.
  expect(said).not.toContain("Both in the cash");
  expect(
    gifPlan(found, null).crossings.map(({ whole }) => whole),
  ).not.toContain("all");
});

it("names the one VIP before there is a count", async () => {
  const found = against([(step) => (step < 6 ? 100 : 110)]);
  const { said } = await render(null, "UTC", found);
  expect(said).toContain("vip_1 vs the cash line");
});

it.each([
  ["none", 90, "Nobody in the cash"],
  ["all", 110, "All 3 in the cash"],
])("pauses when the group reaches %s", async (whole, score, words) => {
  const other = score === 90 ? 110 : 90;
  const found = against(
    [0, 1, 2].map(
      (nth) => (step: number) => (step < 8 + nth * 6 ? other : score),
    ),
  );
  const last = gifPlan(found, null).crossings.at(-1);
  expect(last).toMatchObject({ step: 20, whole });
  expect((await render(null, "UTC", found)).said).toContain(words);
});

it("pauses on nobody left even after the same VIP was told as dropping", () => {
  const flicker = (step: number) =>
    step >= 5 && step < 25 && !(step >= 12 && step < 17) ? 90 : 110;
  const found = against([
    flicker,
    (step) => (step >= 17 ? 90 : 110),
    (step) => (step >= 5 ? 90 : 110),
  ]);
  expect(gifPlan(found, null).crossings).toContainEqual(
    expect.objectContaining({ step: 17, whole: "none" }),
  );
});

it("lets a brief flicker around the line pass", () => {
  const found = against([(step) => (step >= 10 && step < 13 ? 90 : 110)]);
  expect(gifPlan(found, null).holds).toEqual([]);
});

it("names together the VIPs who cross together, each way", async () => {
  const found = against([
    (step) => (step < 10 ? 90 : 110),
    (step) => (step < 11 ? 90 : 110),
    (step) => (step < 10 ? 110 : 90),
    () => 90,
  ]);
  expect(gifPlan(found, null).crossings).toEqual([
    { step: 11, into: [0, 1], out: [2] },
  ]);
  const { said } = await render(null, "UTC", found);
  expect(said).toContain("vip_1 & vip_2 climb into the cash");
  expect(said).toContain("vip_3 drops out of the cash");
});

it("takes leaving the line at the start for no crossing", () => {
  const found = against([
    (step) => (step < 6 ? 100 : 90),
    (step) => (step < 6 ? 100 : step < 20 ? 90 : 110),
    () => 120,
  ]);
  expect(gifPlan(found, null).crossings).toEqual([
    { step: 20, into: [1], out: [] },
  ]);
});

it("tells no VIP's move the same way twice running", () => {
  // Out, briefly back, out again, with the way back too crowded by the others to be chosen.
  const found = against([
    (step) => (step >= 5 && step < 25 && !(step >= 12 && step < 17) ? 90 : 110),
    (step) => (step >= 12 ? 90 : 110),
    (step) => (step >= 13 ? 90 : 110),
    () => 120,
  ]);
  const { crossings } = gifPlan(found, null);
  const twice = crossings.slice(1).flatMap((move, index) => {
    const before = crossings[index];
    return move.out
      .filter((mover) => before?.out.includes(mover))
      .concat(move.into.filter((mover) => before?.into.includes(mover)));
  });
  expect(crossings.length).toBeGreaterThan(1);
  expect(twice).toEqual([]);
});

it("keeps the four crossings that still stand or move the most", () => {
  const flips = (from: number, to: number) => (step: number) =>
    step >= from && step < to ? 90 : 110;
  const found = against([
    flips(4, 9),
    flips(14, 19),
    flips(24, 99),
    flips(9, 14),
  ]);
  const holds = gifPlan(found, null).holds;
  expect(holds).toHaveLength(4);
  expect(holds).toContain(24);
});

it.each([
  [[110, 110, 110, 110], "All 4 cashed", "Nobody below the line"],
  [[90, 90, 90, 90], "None of 4 cashed", "Nobody above the line"],
  [[110, 110], "Both cashed", "Nobody below the line"],
])("ends on how the group did: %j", async (scores, words, nobody) => {
  const found = against(scores.map((score) => () => score));
  const { said } = await render(null, "UTC", found);
  expect(said).toContain(words);
  expect(said).toContain(nobody);
});

it("never prints one row over another while VIPs trade places", async () => {
  const found = against([
    (step) => (step < 10 ? 110 : 90),
    (step) => (step < 10 ? 90 : 110),
  ]);
  const frames: [string, number][][] = [[]];
  const context = recording([]);
  context.fillText = (text, _x, y) => void frames.at(-1)?.push([text, y]);
  await renderReplayGif(
    found,
    { featuredKey: null, timeZone: "UTC" },
    {
      createCanvas: () => ({ getContext: () => context }),
      fontFamily: "Test",
      encoder: {
        palette: () => void frames.splice(0, frames.length, []),
        frame: () => void frames.push([]),
        end: () => new Uint8Array(),
      },
    },
  );
  for (const frame of frames.slice(0, -1)) {
    const [one, two] = ["vip_1", "vip_2"].map(
      (name) => frame.find(([text]) => text === name)?.[1] ?? 0,
    );
    expect(Math.abs((one ?? 0) - (two ?? 0))).toBeGreaterThan(20);
  }
});

/** One VIP's turning point at a step, naming a player. */
const reason = (
  step: number,
  name: string,
  over: { into?: boolean; rostered?: boolean } = {},
) => ({
  step,
  kind: over.into ? ("into_cash" as const) : ("out_of_cash" as const),
  margin: 0,
  player: {
    playerKey: name,
    name,
    gained: 2.3,
    rostered: over.rostered ?? true,
    ownershipPct: 40,
  },
});

/** Two VIPs who drop together at step 10, beside one who stays in, each with their own reason. */
function dropped(...names: [string, string]): Replay {
  const drop = (step: number) => (step < 10 ? 110 : 90);
  const found = against([drop, drop, () => 120]);
  names.forEach((name, index) => {
    const mover = found.vips[index];
    if (mover) mover.turningPoints = [reason(10, name)];
  });
  return found;
}

it("names the player behind a pause every one of them moved on", async () => {
  const found = dropped("Ari Alder", "Ari Alder");
  const { said } = await render(null, "UTC", found);
  expect(said).toContain("vip_1 & vip_2 drop out of the cash");
  expect(said).toContain("Ari Alder +2.30");
});

it("says a player was missed where the VIPs didn't have them", async () => {
  const found = dropped("Ari Alder", "Ari Alder");
  for (const mover of found.vips.slice(0, 2))
    mover.turningPoints = [reason(10, "Bo Brook", { rostered: false })];
  const { said } = await render(null, "UTC", found);
  expect(said).toContain("Missed Bo Brook +2.30");
});

it.each([
  ["their players differ", dropped("Ari Alder", "Bo Brook")],
  ["one has no reason", dropped("Ari Alder", "")],
])("names no player where %s", async (_, found) => {
  const last = found.vips[1];
  if (last?.turningPoints[0]?.player?.name === "") last.turningPoints = [];
  expect(gifPlan(found, null).crossings).toEqual([
    { step: 10, into: [], out: [0, 1] },
  ]);
  const { said } = await render(null, "UTC", found);
  expect(said.join(" ")).not.toContain("+2.30");
});

it("names no player where one climbed and another dropped on them", () => {
  const found = against([
    (step) => (step < 10 ? 110 : 90),
    (step) => (step < 10 ? 90 : 110),
    () => 120,
  ]);
  found.vips.slice(0, 2).forEach((mover, index) => {
    mover.turningPoints = [reason(10, "Ari Alder", { into: index === 1 })];
  });
  expect(gifPlan(found, null).crossings[0]).not.toHaveProperty("play");
});

it.each([
  ["every VIP", 2, "Ari Alder +2.30"],
  ["only the last of them", 3, undefined],
])(
  "under 'nobody in the cash' names a player who moved %s",
  (_, vips, play) => {
    const drop = (step: number) => (step < 10 ? 110 : 90);
    const found = against(
      [drop, drop, (step: number) => (step < 4 ? 110 : 90)].slice(0, vips),
    );
    for (const mover of found.vips.slice(0, 2))
      mover.turningPoints = [reason(10, "Ari Alder")];
    const whole = gifPlan(found, null).crossings.find((move) => move.whole);
    expect(whole?.play).toBe(play);
  },
);

it("counts every VIP in a shared lineup", async () => {
  const { said } = await render(null);
  expect(said).toContain("2 of 2");
  expect(said).toContain("Both cashed");
});

it("lists the VIPs by rank, with no count, where there is never a cash line", async () => {
  const lineless = replay();
  for (const step of lineless.steps) step.cashPoints = null;
  const { said } = await render(null, "UTC", lineless);
  expect(said).toContain("No cash line");
  expect(said).not.toContain("cash line");
  expect(said).toContain("maple_run");
});

it("says the score where the feed has no cash line", async () => {
  const lineless = replay();
  for (const step of lineless.steps) step.cashPoints = null;
  const { said } = await render("v1", "UTC", lineless);
  expect(said).toContain("30.00");
});

it("refuses to feature a VIP the replay doesn't have", async () => {
  await expect(render("nobody")).rejects.toThrow("nobody");
});

it("stops when cancelled part way", async () => {
  const controller = new AbortController();
  let frames = 0;
  await expect(
    render(
      null,
      "UTC",
      shared,
      () => {
        frames += 1;
        controller.abort();
      },
      controller.signal,
    ),
  ).rejects.toThrow(/abort/i);
  expect(frames).toBe(1);
});

it("encodes a whole GIF", () => {
  const encoder = createEncoder();
  const pixels = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]);
  encoder.palette(pixels);
  encoder.frame(pixels, 2, 1, 100);
  const bytes = encoder.end();
  expect(new TextDecoder().decode(bytes.slice(0, 6))).toBe("GIF89a");
  expect(bytes.at(-1)).toBe(0x3b);
});

it("keeps the card's colours those of the app's Dark theme", async () => {
  const { readFile } = await import("node:fs/promises");
  const css = await readFile("src/tailwind.css", "utf8");
  const dark = css.slice(css.indexOf("--background: oklch(0.155"));
  const token = (name: string) =>
    new RegExp(`--${name}: (oklch\\([^)]*\\))`).exec(dark)?.[1];
  const { line, ...colors } = THEME;
  expect(colors).toEqual({
    background: token("background"),
    foreground: token("foreground"),
    muted: token("muted-foreground"),
    raised: token("muted"),
    border: token("border"),
    cashing: token("cashing"),
    miss: token("non-cashing"),
    cashLine: token("cash-line"),
  });
  const lines = [0, 1, 2, 3, 4, 5].map(line);
  expect(
    new Set([...lines, colors.cashing, colors.miss, colors.cashLine]).size,
  ).toBe(9);
});

it("draws no line on the opening, where nothing has happened yet", async () => {
  const frames: string[][] = [[]];
  const context = recording([]);
  context.stroke = () => frames.at(-1)?.push(String(context.strokeStyle));
  await renderReplayGif(
    overtaken(),
    { featuredKey: null, timeZone: "UTC" },
    {
      createCanvas: () => ({ getContext: () => context }),
      fontFamily: "Test",
      encoder: {
        palette: () => void frames.splice(0, frames.length, []),
        frame: () => void frames.push([]),
        end: () => new Uint8Array(),
      },
    },
  );
  const lineColours = [THEME.line(0), THEME.line(1)];
  const drawn = (frame: string[]) =>
    frame.filter((colour) => lineColours.includes(colour));
  expect(drawn(frames[0] ?? [])).toEqual([]);
  expect(drawn(frames.at(-2) ?? [])).not.toEqual([]);
});
