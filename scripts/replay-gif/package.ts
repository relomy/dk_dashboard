// Builds the Pi's package of the replay GIF command: `npm run replay-gif:package` writes
// replay-gif-dist/replay-gif-linux-arm64.tar.gz and its .sha256 (docs/REPLAY_GIF.md).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import lock from "../../package-lock.json";
import { buildCommand, ROOT } from "./lib/build";
import { writeTarball } from "./lib/tarball";

const PLATFORM = "linux-arm64";
const NATIVE = [`@napi-rs/canvas`, `@napi-rs/canvas-${PLATFORM}-gnu`] as const;

/** Unpacks a dependency as the lockfile pins it, whatever this machine has installed. */
async function install(name: (typeof NATIVE)[number], into: string) {
  const { resolved, integrity } = lock.packages[`node_modules/${name}`];
  const response = await fetch(resolved);
  if (!response.ok) throw new Error(`${resolved}: HTTP ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const found = `sha512-${createHash("sha512").update(bytes).digest("base64")}`;
  if (found !== integrity)
    throw new Error(`${name} does not match the lockfile's checksum.`);
  const scratch = await mkdtemp(join(tmpdir(), "replay-gif-"));
  const directory = join(into, "node_modules", name);
  await mkdir(directory, { recursive: true });
  await writeFile(join(scratch, "package.tgz"), bytes);
  execFileSync("tar", [
    "-xzf",
    join(scratch, "package.tgz"),
    "-C",
    directory,
    "--strip-components=1",
  ]);
  await rm(scratch, { recursive: true });
}

const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();

const out = join(ROOT, "replay-gif-dist");
const staging = join(out, "package");
await rm(out, { recursive: true, force: true });
await buildCommand(staging);
for (const name of NATIVE) {
  // oxlint-disable-next-line no-await-in-loop -- two small downloads
  await install(name, staging);
}
// The source it was built from, and the Node it is built and tested for.
const dirty = git("status", "--porcelain") === "" ? "" : "-dirty";
await writeFile(
  join(staging, "VERSION"),
  `${git("rev-parse", "HEAD")}${dirty}\n`,
);
await copyFile(
  join(ROOT, "scripts/replay-gif/.nvmrc"),
  join(staging, "NODE_VERSION"),
);
const name = `replay-gif-${PLATFORM}.tar.gz`;
const { sha256, bytes } = await writeTarball(staging, join(out, name));
console.log(`replay-gif-dist/${name}: ${bytes} bytes, sha256 ${sha256}`);
