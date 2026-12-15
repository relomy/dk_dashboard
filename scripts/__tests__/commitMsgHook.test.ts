import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(path.join(tmpdir(), "commit-msg-"));
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

function commitMessageHook(message: string) {
  const file = path.join(directory, "COMMIT_EDITMSG");
  writeFileSync(file, message);
  return spawnSync("sh", [".husky/commit-msg", file], {
    cwd: ROOT,
    encoding: "utf8",
  });
}

// The rule itself is tested in ts-standard; this covers the wiring.
describe("the commit-msg hook", () => {
  it("accepts a good subject and ignores the body", () => {
    const result = commitMessageHook(
      "build(deps): bump thing\n\nAny body. Without a rule.\n",
    );
    expect(result.status).toBe(0);
  });

  it("rejects a bad subject even when the body holds a good one", () => {
    const result = commitMessageHook("Bad subject\n\nfix: repair thing\n");
    expect(result.status).toBe(1);
    expect(result.stderr).not.toBe("");
  });
});
