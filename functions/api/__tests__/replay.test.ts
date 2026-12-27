import { describe, expect, it } from "vitest";

import { onRequestGet } from "../replay";
import type { EnvBindings } from "../../_shared/types";

type QueryKind = "first" | "all" | "run";

interface D1Call {
  kind: QueryKind;
  sql: string;
  args: unknown[];
}

interface MockD1 {
  prepare: D1Database["prepare"];
  calls: D1Call[];
}

interface MockR2Object {
  text: () => Promise<string>;
}

interface MockR2Bucket {
  get: (key: string) => Promise<MockR2Object | null>;
}

function createMockDb(sessionRow: Record<string, unknown> | null): MockD1 {
  const calls: D1Call[] = [];
  return {
    calls,
    prepare(sql: string) {
      return {
        bind: (...args: unknown[]) => ({
          first: async () => {
            calls.push({ kind: "first", sql, args });
            if (sql.includes("FROM sessions")) {
              return sessionRow;
            }
            return null;
          },
          all: async () => {
            calls.push({ kind: "all", sql, args });
            return { results: [] as Record<string, unknown>[] };
          },
          run: async () => {
            calls.push({ kind: "run", sql, args });
            return {};
          },
        }),
      } as ReturnType<D1Database["prepare"]>;
    },
  };
}

type TestEnv = Omit<EnvBindings, "dk_dashboard_data" | "AUTH_DB"> & {
  dk_dashboard_data: MockR2Bucket;
  AUTH_DB: MockD1;
};

function buildEnv(overrides: Partial<TestEnv> = {}): TestEnv {
  return {
    SESSION_PEPPER: "pepper_secret",
    AUTH_DB: createMockDb({
      session_id: "s1",
      user_id: "u1",
      username: "friend",
      role: "friend",
      must_change_password: 0,
      password_hash: "pbkdf2_sha256$1$salt$hash",
    }),
    dk_dashboard_data: {
      get: async () => null,
    },
    ...overrides,
  };
}

async function invoke(
  url: string,
  env: TestEnv,
  headers?: HeadersInit,
): Promise<Response> {
  return onRequestGet({
    request: new Request(url, { headers }),
    env,
  } as Parameters<typeof onRequestGet>[0]);
}

describe("/api/replay", () => {
  const signedIn = { Cookie: "session_token=tok_1" };
  const url = (id: string) => `https://example.com/api/replay?contest_id=${id}`;

  function bucket(files: Record<string, string>) {
    const keys: string[] = [];
    return {
      keys,
      env: buildEnv({
        dk_dashboard_data: {
          get: async (key: string) => {
            keys.push(key);
            const text = files[key];
            return text === undefined ? null : { text: async () => text };
          },
        },
      }),
    };
  }

  it("refuses a signed-out request without reading the bucket", async () => {
    const { env, keys } = bucket({ "results/replay/123.json": "{}" });

    const response = await invoke(url("123"), env);

    expect(response.status).toBe(401);
    expect(keys).toEqual([]);
  });

  it.each([
    "",
    "abc",
    "12a",
    "../recent",
    "..%2Frecent",
    "1.json",
    "1%2F2",
    "123456789012345678901",
  ])('refuses the contest id "%s" without reading the bucket', async (id) => {
    const { env, keys } = bucket({});

    const response = await invoke(url(id), env, signedIn);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "invalid_contest_id" },
    });
    expect(keys).toEqual([]);
  });

  it("refuses a request with no contest id", async () => {
    const response = await invoke(
      "https://example.com/api/replay",
      bucket({}).env,
      signedIn,
    );

    expect(response.status).toBe(400);
  });

  it("returns 404 when the contest has no replay", async () => {
    const response = await invoke(url("999"), bucket({}).env, signedIn);

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "replay_not_found" },
    });
  });

  const finished = "results/replay/123.json";
  const live = "results/live-replay/123.json";

  it("returns the live file when there is no finished one", async () => {
    const { env, keys } = bucket({ [live]: '{"live":true}' });

    const response = await invoke(url("123"), env, signedIn);

    expect(response.status).toBe(200);
    expect(keys).toEqual([finished, live]);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.text()).resolves.toBe('{"live":true}');
  });

  it("returns the finished file when there are both", async () => {
    const { env, keys } = bucket({
      [live]: '{"live":true}',
      [finished]: "{}",
    });

    const response = await invoke(url("123"), env, signedIn);

    expect(keys).toEqual([finished]);
    await expect(response.text()).resolves.toBe("{}");
  });

  it("returns the contest's file unchanged and uncached", async () => {
    const raw = '{"schema_version": 1 }';
    const { env, keys } = bucket({ "results/replay/123.json": raw });

    const response = await invoke(url("123"), env, signedIn);

    expect(response.status).toBe(200);
    expect(keys).toEqual(["results/replay/123.json"]);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.text()).resolves.toBe(raw);
  });
});
