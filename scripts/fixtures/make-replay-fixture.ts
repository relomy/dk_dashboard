// Writes the synthetic replay fixtures in public/mock/results/replay (see PRODUCER_FIXTURE.md), in
// the format of relomy/dk_results#493, version 1. They are not producer captures: every name is
// invented and every score comes from a seeded generator.
//
//   node --import tsx scripts/fixtures/make-replay-fixture.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { replayFiles } from "./lib/replayFixture";

const DIR = fileURLToPath(
  new URL("../../public/mock/results/replay", import.meta.url),
);

mkdirSync(DIR, { recursive: true });
for (const [id, file] of Object.entries(replayFiles())) {
  const path = `${DIR}/${id}.json`;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(file)}\n`);
  console.log(`${id}: ${file.vips.length} VIPs, ${file.steps.length} steps`);
}
