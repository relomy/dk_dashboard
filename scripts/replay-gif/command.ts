// The command dk_results runs on the Raspberry Pi, bundled into `replay-gif.mjs` (docs/REPLAY_GIF.md):
//
//   node replay-gif.mjs <replay.json> <out.gif>
//
// Exit 0: the whole GIF is at <out.gif>. Exit 3: a valid replay that makes no useful GIF. Exit 2: wrong
// arguments. Exit 1: anything else. Any exit but 0 leaves no <out.gif> and one line on stderr.
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { setImmediate } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseReplay, type Replay } from "../../src/lib/replay";
import {
  createEncoder,
  renderReplayGif,
  type GifCanvas,
  type GifEncoder,
} from "../../src/lib/replayGif";

const EXIT_FAILED = 1;
const EXIT_USAGE = 2;
const EXIT_NO_GIF = 3;
/** Five-minute steps: under this, the VIPs were scored for too short a time to show a story. */
const MIN_SCORED_STEPS = 10;
const FONT = "Geist";

class Failure extends Error {
  readonly code: number;

  constructor(message: string, code: number = EXIT_FAILED) {
    super(message);
    this.code = code;
  }
}

const reason = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

function report(error: unknown) {
  process.stderr.write(`replay-gif: ${reason(error).replace(/\s+/g, " ")}\n`);
  process.exitCode = error instanceof Failure ? error.code : EXIT_FAILED;
}

async function read(path: string): Promise<Replay> {
  try {
    return parseReplay(JSON.parse(await readFile(path, "utf8")));
  } catch (error) {
    throw new Failure(`cannot read the replay ${path}: ${reason(error)}`);
  }
}

function checkUseful({ endsFinal, vips, steps }: Replay) {
  if (!endsFinal)
    throw new Failure("no GIF: the replay is not final", EXIT_NO_GIF);
  const scored = steps.filter((_, step) =>
    vips.some(({ points }) => points[step] !== null),
  ).length;
  if (scored < MIN_SCORED_STEPS)
    throw new Failure(
      `no GIF: too little data, VIPs are scored at ${scored} steps of the ${MIN_SCORED_STEPS} needed`,
      EXIT_NO_GIF,
    );
}

/** The canvas library is native, so it is loaded late enough for a broken one to be reported. */
async function canvasLibrary() {
  const { createCanvas, GlobalFonts } = await import("@napi-rs/canvas");
  for (const part of ["latin", "latin-ext"]) {
    const file = fileURLToPath(
      new URL(`./fonts/geist-${part}-wght-normal.woff2`, import.meta.url),
    );
    if (!GlobalFonts.registerFromPath(file, FONT))
      throw new Failure(`cannot load the font ${file}`);
  }
  // The library's types differ from the page's only in how `getImageData` types its bytes.
  return (width: number, height: number) =>
    // oxlint-disable-next-line quality/no-chained-type-assertions -- see above
    createCanvas(width, height) as unknown as GifCanvas;
}

/**
 * Gives Node a turn after each frame. Without it the canvas's pixel copies aren't freed until the
 * GIF is done, and memory grows several times over.
 */
function yieldingEncoder(): GifEncoder {
  const inner = createEncoder();
  return {
    palette: (pixels) => inner.palette(pixels),
    async frame(pixels, width, height, delayMs) {
      inner.frame(pixels, width, height, delayMs);
      await setImmediate();
    },
    end: () => inner.end(),
  };
}

/** Written beside `path` and renamed, so `path` only ever holds a whole GIF. */
async function publish(path: string, bytes: Uint8Array) {
  const partial = `${path}.${process.pid}.partial`;
  try {
    await writeFile(partial, bytes);
    await rename(partial, path);
  } catch (error) {
    await rm(partial, { force: true });
    throw new Failure(`cannot write ${path}: ${reason(error)}`);
  }
}

async function main(args: string[]) {
  const [input, output] = args;
  if (args.length !== 2 || !input || !output)
    throw new Failure(
      "usage: node replay-gif.mjs <replay.json> <out.gif>",
      EXIT_USAGE,
    );
  if (resolve(input) === resolve(output))
    throw new Failure("the output path is the replay itself", EXIT_USAGE);
  // A GIF left by an earlier run must not pass for this one's.
  await rm(output, { force: true }).catch((error: unknown) => {
    throw new Failure(`cannot write ${output}: ${reason(error)}`);
  });
  const replay = await read(input);
  checkUseful(replay);
  const bytes = await renderReplayGif(
    replay,
    { featuredKey: null, timeZone: "America/New_York" },
    {
      createCanvas: await canvasLibrary(),
      fontFamily: FONT,
      encoder: yieldingEncoder(),
    },
  );
  await publish(output, bytes);
}

process.on("uncaughtException", (error) => {
  report(error);
  process.exit();
});
await main(process.argv.slice(2)).catch(report);
