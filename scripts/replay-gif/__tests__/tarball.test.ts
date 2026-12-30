import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { writeTarball } from "../lib/tarball";

it("packs the same files to the same bytes, which tar unpacks", async () => {
  const root = mkdtempSync(join(tmpdir(), "tarball-"));
  const pack = async (name: string, when: Date) => {
    const dir = join(root, name);
    mkdirSync(join(dir, "fonts"), { recursive: true });
    writeFileSync(join(dir, "fonts/a.woff2"), "a".repeat(700));
    writeFileSync(join(dir, "VERSION"), "abc\n");
    utimesSync(join(dir, "VERSION"), when, when);
    return writeTarball(dir, join(root, `${name}.tar.gz`));
  };
  const first = await pack("one", new Date(0));
  const second = await pack("two", new Date());
  expect(second.sha256).toBe(first.sha256);
  expect(readFileSync(join(root, "one.tar.gz.sha256"), "utf8")).toBe(
    `${first.sha256}  one.tar.gz\n`,
  );
  // The system that wrote it, which gzip would otherwise record, reads as Unix.
  expect(readFileSync(join(root, "one.tar.gz"))[9]).toBe(3);
  const out = join(root, "out");
  mkdirSync(out);
  execFileSync("tar", ["-xzf", join(root, "one.tar.gz"), "-C", out]);
  expect(readFileSync(join(out, "fonts/a.woff2"), "utf8")).toHaveLength(700);
  expect(readFileSync(join(out, "VERSION"), "utf8")).toBe("abc\n");
  rmSync(root, { recursive: true });
});
