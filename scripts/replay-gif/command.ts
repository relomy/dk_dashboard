// The command dk_results runs on the Raspberry Pi, bundled into `replay-gif.mjs` (docs/REPLAY_GIF.md):
//
//   node replay-gif.mjs <replay.json> <out.gif>
//
// Exit 0: the whole GIF is at <out.gif>. Exit 3: a valid replay that makes no useful GIF. Exit 2: wrong
// arguments. Exit 1: anything else. Any exit but 0 leaves no <out.gif> and one line on stderr.
import { renameSync, rmSync, writeFileSync, writeSync } from "node:fs";
import { readdir, readFile, rm, stat } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { setImmediate } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { setFlagsFromString } from "node:v8";
import { parseReplay, type Replay } from "../../src/lib/replay";
import {
  createEncoder,
  renderReplayGif,
  type GifCanvas,
  type GifEncoder,
} from "../../src/lib/replayGif";
import { FONT_FILES } from "./lib/fonts";

const EXIT_FAILED = 1;
const EXIT_USAGE = 2;
const EXIT_NO_GIF = 3;
/** Five-minute steps: under this, the VIPs were scored for too short a time to show a story. */
const MIN_SCORED_STEPS = 10;
/** Real replays are under 100 KB; parsing one hundreds of times that would exhaust the Pi. */
const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const FONT = "Geist";

// On Node 24, `process.exit()` on a signal can deadlock against the Sparkplug compiler's background
// thread, leaving the process alive for good. Without that compiler it doesn't.
setFlagsFromString("--no-sparkplug");

/** The GIF this run is writing, once its arguments are sound. */
let target: string | null = null;

const partialOf = (path: string) => `${path}.${process.pid}.partial`;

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
  // Written at once, so it isn't lost when the process is made to exit.
  writeSync(2, `replay-gif: ${reason(error).replace(/\s+/g, " ")}\n`);
  process.exitCode = error instanceof Failure ? error.code : EXIT_FAILED;
}

/** Ends the run from outside its normal path, leaving nothing at the output. */
function abort(error: unknown) {
  if (target !== null)
    for (const path of [partialOf(target), target])
      rmSync(path, { force: true });
  report(error);
  process.exit();
}

async function read(path: string): Promise<Replay> {
  try {
    const { size } = await stat(path);
    if (size > MAX_INPUT_BYTES)
      throw new Error(
        `it is ${size} bytes, over the limit of ${MAX_INPUT_BYTES}`,
      );
    return parseReplay(JSON.parse(await readFile(path, "utf8")));
  } catch (error) {
    throw new Failure(`cannot read the replay ${path}: ${reason(error)}`);
  }
}

function checkUseful({ endsFinal, vips, steps }: Replay) {
  if (!endsFinal)
    throw new Failure("no GIF: the replay is not final", EXIT_NO_GIF);
  const scored = steps.filter(
    ({ cashPoints }, step) =>
      cashPoints !== null && vips.some(({ points }) => points[step] !== null),
  ).length;
  if (scored < MIN_SCORED_STEPS)
    throw new Failure(
      `no GIF: too little data, VIPs are scored against a cash line at ${scored} steps of the ${MIN_SCORED_STEPS} needed`,
      EXIT_NO_GIF,
    );
}

/** The canvas library is native, so it is loaded late enough for a broken one to be reported. */
async function canvasLibrary() {
  const { createCanvas, GlobalFonts } = await import("@napi-rs/canvas");
  for (const font of FONT_FILES) {
    const file = fileURLToPath(new URL(`./fonts/${font}`, import.meta.url));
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

const cannotWrite = (path: string, error: unknown) =>
  new Failure(`cannot write ${path}: ${reason(error)}`);

/** Removes a GIF, whole or partial, that an earlier run left for this output. */
async function clear(path: string) {
  const name = basename(path);
  const directory = dirname(path);
  const stale = (await readdir(directory)).filter(
    (found) =>
      found.startsWith(`${name}.`) &&
      /^\d+\.partial$/.test(found.slice(name.length + 1)),
  );
  await Promise.all(
    [path, ...stale.map((found) => join(directory, found))].map((found) =>
      rm(found, { force: true }),
    ),
  );
}

/**
 * Written beside `path` and renamed, so `path` only ever holds a whole GIF. Synchronous, so no
 * signal is handled halfway through.
 */
function publish(path: string, bytes: Uint8Array) {
  const partial = partialOf(path);
  try {
    writeFileSync(partial, bytes);
    renameSync(partial, path);
  } catch (error) {
    rmSync(partial, { force: true });
    throw cannotWrite(path, error);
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
  target = output;
  // A GIF left by an earlier run must not pass for this one's.
  await clear(output).catch((error: unknown) => {
    throw cannotWrite(output, error);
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
  publish(output, bytes);
}

process.on("uncaughtException", abort);
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => abort(new Failure(`stopped by ${signal}`)));
await main(process.argv.slice(2)).catch(report);
