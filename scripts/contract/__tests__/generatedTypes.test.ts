import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

import {
  REPLAY_SCHEMA_PATH,
  REPLAY_TYPES_PATH,
  SCHEMA_PATH,
  TYPES_PATH,
  generateReplayTypes,
  generateSnapshotTypes,
} from "../lib/syncContract";

it("commits the types generated from the committed producer schema", async () => {
  const generated = await generateSnapshotTypes(
    readFileSync(SCHEMA_PATH, "utf8"),
  );

  expect(
    readFileSync(TYPES_PATH, "utf8"),
    "run `npm run contract:sync` instead of editing the generated types",
  ).toBe(generated);
});

// Nothing to check until the pinned producer commit publishes a replay schema.
it.runIf(existsSync(REPLAY_SCHEMA_PATH))(
  "commits the types generated from the committed replay schema",
  async () => {
    const generated = await generateReplayTypes(
      readFileSync(REPLAY_SCHEMA_PATH, "utf8"),
    );

    expect(readFileSync(REPLAY_TYPES_PATH, "utf8")).toBe(generated);
  },
);
