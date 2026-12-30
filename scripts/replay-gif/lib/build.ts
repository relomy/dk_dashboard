import { cp, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { FONT_FILES } from "./fonts";

export const ROOT = fileURLToPath(new URL("../../..", import.meta.url));

const GEIST = "node_modules/@fontsource-variable/geist";

/**
 * Writes the command and the files beside it into `out`. The canvas library stays outside the
 * bundle: it has to be found from `out`, in a `node_modules` there or above.
 */
export async function buildCommand(out: string) {
  await build({
    absWorkingDir: ROOT,
    entryPoints: ["scripts/replay-gif/command.ts"],
    outfile: join(out, "replay-gif.mjs"),
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node24",
    external: ["@napi-rs/canvas"],
    logLevel: "warning",
  });
  await mkdir(join(out, "fonts"), { recursive: true });
  await mkdir(join(out, "licenses"), { recursive: true });
  const copy = (from: string, to: string) =>
    cp(join(ROOT, from), join(out, to));
  await Promise.all([
    ...FONT_FILES.map((font) =>
      copy(`${GEIST}/files/${font}`, `fonts/${font}`),
    ),
    copy(`${GEIST}/LICENSE`, "licenses/geist-LICENSE"),
    copy("node_modules/gifenc/LICENSE.md", "licenses/gifenc-LICENSE.md"),
    // What is compiled into the canvas library.
    cp(join(ROOT, "scripts/replay-gif/licenses"), join(out, "licenses"), {
      recursive: true,
    }),
  ]);
}
