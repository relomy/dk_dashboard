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

it("pauses on a change of leader and says who leads", async () => {
  expect(gifPlan(overtaken(), null).holds).toEqual([10]);
  const { said } = await render(null, "UTC", overtaken());
  expect(said).toContain("juniper_fox leads the VIPs");
  expect(said).toContain("juniper_fox finishes top of the VIPs");
});

it("calls nobody the leader when there is one lineup", async () => {
  const { said } = await render(null);
  expect(said.filter((text) => text.includes("of the VIPs"))).toEqual([]);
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
