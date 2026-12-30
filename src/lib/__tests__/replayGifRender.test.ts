// @vitest-environment node
import { expect, it } from "vitest";
import {
  renderReplayGif,
  type CardContext,
  type GifEncoder,
} from "../replayGif";
import { THEME } from "../replayGif/theme";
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

async function render(featuredKey: string | null, timeZone = "UTC") {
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
    shared,
    { featuredKey, timeZone },
    {
      createCanvas: (width, height) => {
        sizes.push([width, height]);
        const context = recording(said);
        return { getContext: () => context };
      },
      fontFamily: "Test",
      encoder,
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

it("keeps the card's colours those of the app's Dark theme", async () => {
  const { readFile } = await import("node:fs/promises");
  const css = await readFile("src/tailwind.css", "utf8");
  const { vip: vipColor, ...colors } = THEME;
  for (const color of [
    ...Object.values(colors),
    ...[0, 1, 2, 3, 4, 5].map(vipColor),
  ])
    expect(css).toContain(color);
});
