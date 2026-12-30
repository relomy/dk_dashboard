// The built command, run as dk_results runs it, on the mock mode's synthetic replays.
import { spawn, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  truncateSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { buildCommand, ROOT } from "../lib/build";

/** Over this and frames are piling up: about 230 MB when they don't, 570 MB when they do. */
const MEMORY_MB = 350;
const TIMEOUT = 120_000;

interface Fixture {
  ends_final: boolean;
  steps: { at: string; cash_points: number | null }[];
  players: Record<string, { points: unknown[]; status: unknown[] }>;
  vips: {
    points: unknown[];
    rank: unknown[];
    turning_points: { step: number }[];
  }[];
}

function fixture(id: string): Fixture {
  const path = join(ROOT, `public/mock/results/replay/${id}.json`);
  return JSON.parse(readFileSync(path, "utf8")) as Fixture;
}

/** The same contest told over `count` five-minute steps. */
function resized(file: Fixture, count: number): Fixture {
  const each = <T>(values: T[]): T[] =>
    Array.from({ length: count }, (_, step) => {
      const from = Math.floor((step * values.length) / count);
      return values.slice(from, from + 1);
    }).flat();
  const start = Date.parse(file.steps[0]?.at ?? "");
  const long = structuredClone(file);
  long.steps = each(file.steps).map((step, index) => {
    const at = new Date(start + index * 300_000).toISOString();
    return Object.assign(structuredClone(step), { at });
  });
  for (const player of Object.values(long.players)) {
    player.points = each(player.points);
    player.status = each(player.status);
  }
  for (const vip of long.vips) {
    vip.points = each(vip.points);
    vip.rank = each(vip.rank);
    for (const point of vip.turning_points)
      point.step = Math.floor((point.step * count) / file.steps.length);
  }
  return long;
}

let built = "";
let work = "";

beforeAll(async () => {
  // Under the repo's node_modules, so the command finds the canvas library.
  const temporary = join(ROOT, "node_modules/.tmp");
  mkdirSync(temporary, { recursive: true });
  built = mkdtempSync(join(temporary, "replay-gif-test-"));
  work = join(built, "work");
  mkdirSync(work);
  await buildCommand(built);
}, TIMEOUT);

afterAll(() => rmSync(built, { recursive: true, force: true }));

function runFrom(install: string, ...args: string[]) {
  // Tells the peak memory, in KB, on the way out.
  const probe =
    "data:text/javascript,process.on('exit',()=>process.stdout.write(String(process.resourceUsage().maxRSS)))";
  const found = spawnSync(
    process.execPath,
    ["--import", probe, join(install, "replay-gif.mjs"), ...args],
    { encoding: "utf8" },
  );
  return {
    code: found.status,
    stderr: found.stderr,
    peakMB: Number(found.stdout) / 1024,
  };
}

const run = (...args: string[]) => runFrom(built, ...args);

function input(name: string, content: unknown) {
  const path = join(work, name);
  writeFileSync(
    path,
    typeof content === "string" ? content : JSON.stringify(content),
  );
  return path;
}

it("ships the licences of what it is built from", () => {
  expect(readdirSync(join(built, "licenses"))).toEqual(
    expect.arrayContaining([
      "NOTICE.txt",
      "skia.txt",
      "libaom.txt",
      "libaom-PATENTS.txt",
      "libavif-1.txt",
      "libavif-2.txt",
      "libyuv.txt",
      "geist-LICENSE",
      "gifenc-LICENSE.md",
    ]),
  );
});

it(
  "writes a whole GIF of a 200-step replay without piling up memory",
  () => {
    const out = join(work, "out.gif");
    const found = run(
      input("long.json", resized(fixture("900000002"), 200)),
      out,
    );
    expect(found.stderr).toBe("");
    expect(found.code).toBe(0);
    const gif = readFileSync(out);
    expect(gif.subarray(0, 6).toString()).toBe("GIF89a");
    expect(gif.at(-1)).toBe(0x3b);
    expect(found.peakMB).toBeGreaterThan(0);
    expect(found.peakMB).toBeLessThan(MEMORY_MB);
    expect(
      readdirSync(work).filter((name) => name.includes("partial")),
    ).toEqual([]);
  },
  TIMEOUT,
);

const full = fixture("900000001");

/** `full` with a VIP score at only the first `count` steps. */
function scoredAt(count: number): Fixture {
  const sparse = structuredClone(full);
  for (const vip of sparse.vips)
    vip.points = vip.points.map((points, step) =>
      step < count ? points : null,
    );
  return sparse;
}

const noLine = structuredClone(full);
for (const step of noLine.steps) step.cash_points = null;

it(
  "makes a GIF from the fewest scored steps it takes",
  () => {
    const out = join(work, "fewest.gif");
    const found = run(input("ten.json", resized(full, 10)), out);
    expect(found.stderr).toBe("");
    expect(found.code).toBe(0);
    expect(existsSync(out)).toBe(true);
  },
  TIMEOUT,
);

it.each([
  ["a replay that is not final", 3, "not final", fixture("900000003")],
  ["too few scored steps", 3, "too little data", resized(full, 9)],
  ["no VIPs", 3, "too little data", fixture("900000007")],
  ["VIPs rarely scored", 3, "too little data", scoredAt(9)],
  ["no cash line", 3, "too little data", noLine],
  ["text that is not JSON", 1, "cannot read the replay", "<html>\n</html>"],
  ["JSON that is not a replay", 1, "Invalid replay response", { a: 1 }],
])(
  "exits on %s with %i, one line and no GIF",
  (_, code, says, content) => {
    // One left by an earlier run goes too.
    const out = input("stale.gif", "old");
    const found = run(input("in.json", content), out);
    expect(found.code).toBe(code);
    expect(found.stderr).toMatch(/^replay-gif: [^\n]+\n$/);
    expect(found.stderr).toContain(says);
    expect(existsSync(out)).toBe(false);
  },
  TIMEOUT,
);

it(
  "tells apart a missing replay, an unwritable output and wrong arguments",
  () => {
    const out = join(work, "none.gif");
    const good = input("good.json", full);
    for (const [code, args] of [
      [1, [join(work, "absent.json"), out]],
      [1, [good, join(work, "no-such-folder/out.gif")]],
      [1, [good, work]],
      [2, [good]],
      [2, [good, out, "extra"]],
      [2, [good, good]],
    ] as const) {
      const found = run(...args);
      expect(found.code).toBe(code);
      expect(found.stderr).toMatch(/^replay-gif: [^\n]+\n$/);
    }
    expect(existsSync(out)).toBe(false);
    expect(existsSync(good)).toBe(true);
  },
  TIMEOUT,
);

it(
  "rejects an oversized replay without reading it",
  () => {
    const huge = input("huge.json", "");
    truncateSync(huge, 600 * 1024 * 1024);
    const out = join(work, "huge.gif");
    const found = run(huge, out);
    rmSync(huge);
    expect(found.code).toBe(1);
    expect(found.stderr).toMatch(
      /^replay-gif: [^\n]+ over the limit [^\n]+\n$/,
    );
    expect(existsSync(out)).toBe(false);
  },
  TIMEOUT,
);

it(
  "clears what a killed run left for this output, and nothing else",
  () => {
    const folder = mkdtempSync(join(work, "stale-"));
    const kept = [
      "other.gif.12.partial",
      "out.gif.old.partial",
      "out.gif.12.partial.bak",
    ];
    for (const name of [...kept, "out.gif.12.partial", "out.gif.345.partial"])
      writeFileSync(join(folder, name), "left");
    const found = run(input("good.json", full), join(folder, "out.gif"));
    expect(found.code).toBe(0);
    expect(readdirSync(folder).sort()).toEqual(["out.gif", ...kept].sort());
  },
  TIMEOUT,
);

it.each(["SIGTERM", "SIGINT"] as const)(
  "says it was stopped by %s, leaving nothing",
  async (signal) => {
    const out = join(work, `${signal}.gif`);
    // Signals itself once the canvas has been asked to draw, partway through the run.
    const probe = `data:text/javascript,import fs from"node:fs";const t=setInterval(()=>{if(process.report.getReport().sharedObjects.some(f=>f.endsWith(".node"))){clearInterval(t);process.kill(process.pid,"${signal}")}},1);t.unref()`;
    const child = spawn(process.execPath, [
      "--import",
      probe,
      join(built, "replay-gif.mjs"),
      input(`${signal}.json`, resized(full, 200)),
      out,
    ]);
    let stderr = "";
    child.stderr.on("data", (data) => (stderr += String(data)));
    const code = await new Promise((resolve) => child.on("close", resolve));
    expect(code).toBe(1);
    expect(stderr).toBe(`replay-gif: stopped by ${signal}\n`);
    expect(
      readdirSync(work).filter((name) => name.startsWith(`${signal}.gif`)),
    ).toEqual([]);
  },
  TIMEOUT,
);

it.each([
  ["the canvas library", /canvas/],
  ["a font", /cannot load the font/],
])(
  "reports a broken install without %s in one line",
  (missing, says) => {
    // Outside the repo, so only what is put beside it can be found.
    const install = mkdtempSync(join(tmpdir(), "replay-gif-broken-"));
    cpSync(built, install, {
      recursive: true,
      filter: (source) => !source.startsWith(work),
    });
    if (missing === "a font") {
      cpSync(
        join(ROOT, "node_modules/@napi-rs"),
        join(install, "node_modules/@napi-rs"),
        { recursive: true },
      );
      rmSync(join(install, "fonts/geist-cyrillic-wght-normal.woff2"));
    }
    const out = join(install, "out.gif");
    const found = runFrom(install, input("good.json", full), out);
    expect(found.code).toBe(1);
    expect(found.stderr).toMatch(/^replay-gif: [^\n]+\n$/);
    expect(found.stderr).toMatch(says);
    expect(existsSync(out)).toBe(false);
    rmSync(install, { recursive: true });
  },
  TIMEOUT,
);
