// Writes the large-field contests into public/mock/results/recent.json (see PRODUCER_FIXTURE.md),
// leaving its other contests as they are. They are not producer captures.
//
//   node --import tsx scripts/fixtures/make-results-fixture.ts
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resultsContests } from "./lib/resultsFixture";

const PATH = fileURLToPath(
  new URL("../../public/mock/results/recent.json", import.meta.url),
);

interface Contest {
  contest_id: string;
  entries: unknown[];
}

const file = JSON.parse(readFileSync(PATH, "utf8")) as {
  contests: Contest[];
};
const made = new Map<string, Contest>(
  resultsContests().map((contest) => [contest.contest_id, contest]),
);
const contests = file.contests.map((contest) => {
  const replaced = made.get(contest.contest_id);
  made.delete(contest.contest_id);
  return replaced ?? contest;
});
contests.push(...made.values());

const written = contests.map(({ entries, ...facts }) => {
  const rows = entries.map((entry) => `    ${JSON.stringify(entry)}`);
  const head = JSON.stringify(facts, null, 2).slice(0, -2);
  return `${head},\n  "entries": [\n${rows.join(",\n")}\n  ]\n}`.replace(
    /^ {2}/gm,
    "      ",
  );
});
writeFileSync(
  PATH,
  `{\n  "schema_version": 1,\n  "contests": [\n    ${written.join(",\n    ")}\n  ]\n}\n`,
);
console.log(`${contests.length} contests`);
