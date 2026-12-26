import { describe, expect, it } from "vitest";

import { onRequestGet, onRequestPost } from "../draftkings-username";

interface Call {
  sql: string;
  args: unknown[];
}

interface Statement {
  sql: string;
  args: unknown[];
  run: () => Promise<unknown>;
}

function createDb(saved: string | null, opts: { failAudit?: boolean } = {}) {
  const calls: Call[] = [];
  const db = {
    calls,
    // Like D1, a batch applies all its statements or none of them.
    async batch(statements: Statement[]) {
      if (opts.failAudit && statements.some((s) => s.sql.includes("audit"))) {
        throw new Error("D1 unavailable");
      }
      await Promise.all(statements.map((statement) => statement.run()));
    },
    prepare(sql: string) {
      return {
        bind: (...args: unknown[]) => ({
          sql,
          args,
          first: async () => {
            calls.push({ sql, args });
            if (sql.includes("FROM sessions")) {
              return {
                session_id: "s1",
                expires_at: "2999-01-01T00:00:00.000Z",
                user_id: "u1",
                username: "Login_Name",
                role: "friend",
                must_change_password: 0,
                password_hash: "x",
              };
            }
            return { draftkings_username: saved };
          },
          run: async () => {
            calls.push({ sql, args });
            return {};
          },
        }),
      };
    },
  };
  return db;
}

function post(
  body: Record<string, unknown>,
  opts: { origin?: string; csrf?: boolean; session?: boolean } = {},
): Request {
  const {
    origin = "https://dashboard.example",
    csrf = true,
    session = true,
  } = opts;
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (origin) headers.Origin = origin;
  const cookies: string[] = [];
  if (csrf) {
    headers["X-CSRF-Token"] = "abc";
    cookies.push("csrf_token=abc");
  }
  if (session) cookies.push("session_token=tok");
  if (cookies.length) headers.Cookie = cookies.join("; ");
  return new Request(
    "https://dashboard.example/api/account/draftkings-username",
    {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    },
  );
}

function run(
  fn: typeof onRequestPost,
  request: Request,
  db: ReturnType<typeof createDb>,
) {
  return fn({
    request,
    env: {
      AUTH_DB: db,
      SESSION_PEPPER: "pepper_secret",
      ALLOWED_ORIGINS: "https://preview.dashboard.pages.dev",
    },
  } as Parameters<typeof onRequestPost>[0]);
}

describe("/api/account/draftkings-username", () => {
  it("GET falls back to the login name when none is saved", async () => {
    const db = createDb(null);
    const res = await run(
      onRequestGet,
      new Request("https://dashboard.example/x", {
        headers: { Cookie: "session_token=tok" },
      }),
      db,
    );
    expect(await res.json()).toEqual({
      draftkings_username: null,
      login_username: "Login_Name",
      effective_username: "Login_Name",
    });
    const read = db.calls.find((c) =>
      c.sql.includes("draftkings_username FROM users"),
    );
    expect(read?.args).toEqual(["u1"]);
  });

  it("GET returns the saved name", async () => {
    const res = await run(
      onRequestGet,
      new Request("https://dashboard.example/x", {
        headers: { Cookie: "session_token=tok" },
      }),
      createDb("DK_Name"),
    );
    expect(await res.json()).toMatchObject({
      draftkings_username: "DK_Name",
      effective_username: "DK_Name",
    });
  });

  it("GET without a session is refused", async () => {
    const res = await run(
      onRequestGet,
      new Request("https://dashboard.example/x"),
      createDb(null),
    );
    expect(res.status).toBe(401);
  });

  it("POST trims, keeps capitals, writes only the caller's row and audits", async () => {
    const db = createDb(null);
    const res = await run(
      onRequestPost,
      post({ draftkings_username: "  MixedCase  " }),
      db,
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      draftkings_username: "MixedCase",
      effective_username: "MixedCase",
    });
    const update = db.calls.find((c) => c.sql.startsWith("UPDATE users"));
    expect(update?.args[0]).toBe("MixedCase");
    expect(update?.args[2]).toBe("u1");
    const audit = db.calls.find((c) =>
      c.sql.includes("INSERT INTO auth_audit_log"),
    );
    expect(audit?.args[2]).toBe("draftkings_username_change");
  });

  it.each([null, "   "])("POST %j clears back to the login name", async (v) => {
    const db = createDb("Old");
    const res = await run(onRequestPost, post({ draftkings_username: v }), db);
    expect(await res.json()).toMatchObject({
      draftkings_username: null,
      effective_username: "Login_Name",
    });
    expect(
      db.calls.find((c) => c.sql.startsWith("UPDATE users"))?.args[0],
    ).toBeNull();
  });

  it("POST accepts 64 characters and refuses 65", async () => {
    const ok = await run(
      onRequestPost,
      post({ draftkings_username: "a".repeat(64) }),
      createDb(null),
    );
    expect(ok.status).toBe(200);
    const db = createDb(null);
    const bad = await run(
      onRequestPost,
      post({ draftkings_username: "a".repeat(65) }),
      db,
    );
    expect(bad.status).toBe(400);
    expect(db.calls.some((c) => c.sql.startsWith("UPDATE users"))).toBe(false);
  });

  it("POST counts characters, not UTF-16 units, against the 64 limit", async () => {
    const ok = await run(
      onRequestPost,
      post({ draftkings_username: "😀".repeat(64) }),
      createDb(null),
    );
    expect(ok.status).toBe(200);
    const bad = await run(
      onRequestPost,
      post({ draftkings_username: "😀".repeat(65) }),
      createDb(null),
    );
    expect(bad.status).toBe(400);
  });

  it("POST refuses a non-string value", async () => {
    const res = await run(
      onRequestPost,
      post({ draftkings_username: 5 }),
      createDb(null),
    );
    expect(res.status).toBe(400);
  });

  it("POST saves the name and its audit event in one batch, so a failed audit event saves nothing", async () => {
    const db = createDb(null, { failAudit: true });
    await expect(
      run(onRequestPost, post({ draftkings_username: "New" }), db),
    ).rejects.toThrow("D1 unavailable");
    expect(db.calls.some((c) => c.sql.startsWith("UPDATE users"))).toBe(false);
  });

  it.each([
    ["origin", { origin: "https://evil.example" }, 403],
    ["origin", { origin: "" }, 403],
    ["csrf", { csrf: false }, 403],
    ["session", { session: false }, 401],
  ])("POST without a valid %s is refused", async (_n, opts, status) => {
    const db = createDb(null);
    const res = await run(
      onRequestPost,
      post({ draftkings_username: "x" }, opts),
      db,
    );
    expect(res.status).toBe(status);
    expect(db.calls.some((c) => c.sql.startsWith("UPDATE users"))).toBe(false);
  });
});
