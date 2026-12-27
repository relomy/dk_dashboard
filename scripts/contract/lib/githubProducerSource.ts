import { PRODUCER_REPO, type ProducerSource } from "./syncContract";

const CONTRACT_DIR = "contract";

const RETRY_STATUSES = new Set([429, 500, 502, 503, 504]);
const ATTEMPTS = 3;

/**
 * Anonymous api.github.com calls share a rate limit per runner IP, so CI passes GITHUB_TOKEN (read-only use on a
 * public repo) to get a per-token limit; locally it falls back to anonymous. Transient failures are retried.
 */
async function fetchText(url: string): Promise<string> {
  const text = await fetchPublished(url);
  if (text === null) throw new Error(`GET ${url} failed: HTTP 404`);
  return text;
}

/** As `fetchText`, but null for a file that isn't there. */
async function fetchPublished(url: string): Promise<string | null> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
  };
  const token = url.startsWith("https://api.github.com/")
    ? process.env.GITHUB_TOKEN
    : undefined;
  if (token) headers.Authorization = `Bearer ${token}`;
  for (let attempt = 1; ; attempt++) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- Each retry depends on the previous response.
    const response = await fetch(url, { headers });
    if (response.ok) return response.text();
    if (response.status === 404) return null;
    if (attempt >= ATTEMPTS || !RETRY_STATUSES.has(response.status)) {
      throw new Error(`GET ${url} failed: HTTP ${response.status}`);
    }
    // oxlint-disable-next-line eslint/no-await-in-loop -- Wait for the backoff before retrying.
    await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
  }
}

const rawUrl = (commit: string, file: string) =>
  `https://raw.githubusercontent.com/${PRODUCER_REPO}/${commit}/${CONTRACT_DIR}/${file}`;

async function listJson(commit: string, dir: string): Promise<string[]> {
  const entries = JSON.parse(
    await fetchText(
      `https://api.github.com/repos/${PRODUCER_REPO}/contents/${CONTRACT_DIR}/${dir}?ref=${commit}`,
    ),
  ) as Array<{
    name: string;
    type: string;
  }>;
  return entries
    .filter((entry) => entry.type === "file" && entry.name.endsWith(".json"))
    .map((entry) => entry.name);
}

/** The producer's contract read from its public GitHub repository at a commit; no credentials. */
export const githubProducerSource: ProducerSource = {
  readSchema: (commit) => fetchText(rawUrl(commit, "snapshot.schema.json")),
  listGoldens: (commit) => listJson(commit, "goldens"),
  readGolden: (commit, name) => fetchText(rawUrl(commit, `goldens/${name}`)),
  readReplaySchema: (commit) =>
    fetchPublished(rawUrl(commit, "replay.schema.json")),
  listReplayGoldens: (commit) => listJson(commit, "replay-goldens"),
  readReplayGolden: (commit, name) =>
    fetchText(rawUrl(commit, `replay-goldens/${name}`)),
};
