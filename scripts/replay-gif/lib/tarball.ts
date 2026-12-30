import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { basename, join, relative, sep } from "node:path";
import { gzipSync } from "node:zlib";

// A .tar.gz whose bytes depend only on the files' names and contents, so the same commit always
// packs to the same checksum: no times, owners or directory order from the build machine.

const BLOCK = 512;
const encoder = new TextEncoder();

function header(name: string, size: number): Uint8Array {
  if (encoder.encode(name).length > 100)
    throw new Error(`Name too long for a tar header: ${name}`);
  const block = new Uint8Array(BLOCK);
  const write = (text: string, at: number) =>
    block.set(encoder.encode(text), at);
  const octal = (value: number, at: number, length: number) =>
    write(value.toString(8).padStart(length - 1, "0"), at);
  write(name, 0);
  octal(0o644, 100, 8);
  octal(0, 108, 8);
  octal(0, 116, 8);
  octal(size, 124, 12);
  octal(0, 136, 12);
  // The checksum is summed with its own field as spaces.
  write(" ".repeat(8), 148);
  write("0", 156);
  write("ustar\u000000", 257);
  let sum = 0;
  for (const byte of block) sum += byte;
  write(`${sum.toString(8).padStart(6, "0")}\0 `, 148);
  return block;
}

/** Packs every file under `dir` into `target`, and writes `target.sha256` for `sha256sum -c`. */
export async function writeTarball(dir: string, target: string) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  const names = entries
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(dir, join(entry.parentPath, entry.name)).split(sep).join("/"),
    )
    .sort();
  const blocks: Uint8Array[] = [];
  for (const name of names) {
    // oxlint-disable-next-line no-await-in-loop -- in order, on purpose
    const data = await readFile(join(dir, name));
    blocks.push(header(name, data.length), data);
    blocks.push(new Uint8Array((BLOCK - (data.length % BLOCK)) % BLOCK));
  }
  blocks.push(new Uint8Array(BLOCK * 2));
  const tar = new Uint8Array(
    await new Blob(blocks as BlobPart[]).arrayBuffer(),
  );
  const packed = gzipSync(tar, { level: 9 });
  // gzip records the system that wrote it; say Unix wherever this runs.
  packed[9] = 3;
  await writeFile(target, packed);
  const sha256 = createHash("sha256").update(packed).digest("hex");
  await writeFile(`${target}.sha256`, `${sha256}  ${basename(target)}\n`);
  return { sha256, bytes: packed.length };
}
