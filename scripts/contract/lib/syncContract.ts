import { compile } from "json-schema-to-typescript";

export const PRODUCER_REPO = "relomy/dk_results";
export const PIN_PATH = "contract/producer-pin.json";
export const SCHEMA_PATH = "contract/snapshot.schema.json";
export const GOLDENS_DIR = "contract/goldens";
export const TYPES_PATH = "src/lib/generated/snapshot.ts";
export const REPLAY_SCHEMA_PATH = "contract/replay.schema.json";
export const REPLAY_GOLDENS_DIR = "contract/replay-goldens";
export const REPLAY_TYPES_PATH = "src/lib/generated/replay.ts";

const FULL_SHA = /^[0-9a-f]{40}$/;

/** The producer's published contract artifacts at a commit. */
export interface ProducerSource {
  readSchema(commit: string): string | Promise<string>;
  listGoldens(commit: string): string[] | Promise<string[]>;
  readGolden(commit: string, name: string): string | Promise<string>;
  /** Null at a commit from before the producer published the replay file (relomy/dk_results#493). */
  readReplaySchema(commit: string): string | null | Promise<string | null>;
  listReplayGoldens(commit: string): string[] | Promise<string[]>;
  readReplayGolden(commit: string, name: string): string | Promise<string>;
}

/** The dashboard repository's files, as paths relative to its root. */
export interface ContractFiles {
  write(path: string, text: string): void;
  remove(path: string): void;
  /** File names directly under `dir`. */
  list(dir: string): string[];
}

export interface SyncDeps {
  source: ProducerSource;
  files: ContractFiles;
}

const banner = (schemaPath: string) => `/* eslint-disable */
/**
 * GENERATED FILE: do not edit. Run \`npm run contract:sync\` to regenerate it from
 * ${schemaPath}, the schema relomy/dk_results exports.
 */`;

function generateTypes(
  schemaText: string,
  name: string,
  schemaPath: string,
): Promise<string> {
  return compile(JSON.parse(schemaText), name, {
    bannerComment: banner(schemaPath),
    additionalProperties: false,
  });
}

/** The snapshot types for a producer schema; a pure function of the schema text. */
export const generateSnapshotTypes = (schemaText: string) =>
  generateTypes(schemaText, "Snapshot", SCHEMA_PATH);

/** The replay file's types, as above. */
export const generateReplayTypes = (schemaText: string) =>
  generateTypes(schemaText, "Replay", REPLAY_SCHEMA_PATH);

/** One published file format: its schema, goldens and generated types. */
interface Artifacts {
  schemaPath: string;
  goldensDir: string;
  typesPath: string;
  schema: string;
  goldens: Map<string, string>;
  types: string;
}

async function readGoldens(
  names: string[],
  read: (name: string) => string | Promise<string>,
) {
  const goldens = new Map<string, string>();
  for (const name of names)
    // oxlint-disable-next-line eslint/no-await-in-loop -- Read golden fixtures from the producer in order.
    goldens.set(name, await read(name));
  return goldens;
}

async function readSnapshot(
  commit: string,
  source: ProducerSource,
): Promise<Artifacts> {
  const schema = await source.readSchema(commit);
  const goldens = await readGoldens(await source.listGoldens(commit), (name) =>
    source.readGolden(commit, name),
  );
  return {
    schemaPath: SCHEMA_PATH,
    goldensDir: GOLDENS_DIR,
    typesPath: TYPES_PATH,
    schema,
    goldens,
    types: await generateSnapshotTypes(schema),
  };
}

async function readReplay(
  commit: string,
  source: ProducerSource,
): Promise<Artifacts | null> {
  const schema = await source.readReplaySchema(commit);
  if (schema === null) return null;
  const goldens = await readGoldens(
    await source.listReplayGoldens(commit),
    (name) => source.readReplayGolden(commit, name),
  );
  return {
    schemaPath: REPLAY_SCHEMA_PATH,
    goldensDir: REPLAY_GOLDENS_DIR,
    typesPath: REPLAY_TYPES_PATH,
    schema,
    goldens,
    types: await generateReplayTypes(schema),
  };
}

function store(files: ContractFiles, artifacts: Artifacts) {
  const { schemaPath, goldensDir, typesPath, schema, goldens, types } =
    artifacts;
  files.write(schemaPath, schema);
  for (const stale of files.list(goldensDir)) {
    if (!goldens.has(stale)) files.remove(`${goldensDir}/${stale}`);
  }
  for (const [name, text] of goldens)
    files.write(`${goldensDir}/${name}`, text);
  files.write(typesPath, types);
}

/**
 * Takes the producer's contract at `commit`: stores its exported schemas and golden files, generates
 * the types from the schemas, and records the pin. Everything is fetched and generated before any file
 * is touched, so a failure leaves the repository as it was.
 */
export async function syncContract(
  commit: string,
  { source, files }: SyncDeps,
): Promise<void> {
  if (!FULL_SHA.test(commit)) {
    throw new Error(
      `Expected a full 40-character commit SHA, got "${commit}".`,
    );
  }

  const snapshot = await readSnapshot(commit, source);
  const replay = await readReplay(commit, source);

  store(files, snapshot);
  if (replay) store(files, replay);
  files.write(
    PIN_PATH,
    `${JSON.stringify({ repo: PRODUCER_REPO, commit }, null, 2)}\n`,
  );
}
