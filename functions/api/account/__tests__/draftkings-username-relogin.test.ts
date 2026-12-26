import { describe, expect, it } from "vitest";

import { onRequestPost as login } from "../../auth/login";
import { onRequestPost as logout } from "../../auth/logout";
import { onRequestGet, onRequestPost } from "../draftkings-username";
import { hashPassword } from "../../../_shared/password";

interface SessionRow {
  id: string;
  token_hash: string;
  revoked: boolean;
}

// A small in-memory stand-in for the tables these handlers touch, so state
// written by one request is visible to the next.
async function createStatefulDb() {
  const user = {
    id: "u1",
    username: "Login_Name",
    password_hash: await hashPassword("secret"),
    role: "friend",
    is_active: 1,
    must_change_password: 0,
    temp_password_expires_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    last_login_at: null,
    draftkings_username: null as string | null,
  };
  const sessions: SessionRow[] = [];

  return {
    async batch(statements: { run: () => Promise<unknown> }[]) {
      await Promise.all(statements.map((statement) => statement.run()));
    },
    prepare(sql: string) {
      return {
        bind: (...args: unknown[]) => ({
          first: async () => {
            if (sql.includes("FROM sessions")) {
              const row = sessions.find(
                (s) => s.token_hash === args[0] && !s.revoked,
              );
              return row
                ? {
                    session_id: row.id,
                    expires_at: "2999-01-01T00:00:00.000Z",
                    user_id: user.id,
                    username: user.username,
                    role: user.role,
                    must_change_password: user.must_change_password,
                    password_hash: user.password_hash,
                  }
                : null;
            }
            if (sql.startsWith("SELECT draftkings_username")) {
              return { draftkings_username: user.draftkings_username };
            }
            if (sql.startsWith("SELECT * FROM users")) {
              return args[0] === user.username ? user : null;
            }
            return null;
          },
          all: async () => ({ results: [] }),
          run: async () => {
            if (sql.startsWith("INSERT INTO sessions")) {
              sessions.push({
                id: String(args[0]),
                token_hash: String(args[2]),
                revoked: false,
              });
            } else if (sql.startsWith("UPDATE sessions SET revoked_at")) {
              const row = sessions.find((s) => s.id === args[1]);
              if (row) row.revoked = true;
            } else if (sql.startsWith("UPDATE users SET draftkings_username")) {
              user.draftkings_username = args[0] as string | null;
            }
            return {};
          },
        }),
      };
    },
  };
}

const ORIGIN = "https://dashboard.example";

function env(db: Awaited<ReturnType<typeof createStatefulDb>>) {
  return { AUTH_DB: db, SESSION_PEPPER: "pepper_secret" };
}

function cookieValue(response: Response, name: string): string {
  for (const header of response.headers.getSetCookie()) {
    const match = header.match(new RegExp(`^${name}=([^;]*)`));
    if (match?.[1]) return match[1];
  }
  throw new Error(`no ${name} cookie set`);
}

function jsonPost(
  path: string,
  cookie: string,
  csrf: string,
  body: Record<string, unknown>,
) {
  return new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      Origin: ORIGIN,
      "X-CSRF-Token": csrf,
      Cookie: cookie,
    },
    body: JSON.stringify(body),
  });
}

describe("DraftKings username across sign-out and sign-in", () => {
  it("is still there after signing out and back in", async () => {
    const db = await createStatefulDb();
    const bindings = env(db);

    async function signIn() {
      const res = await login({
        request: jsonPost("/api/auth/login", "csrf_token=c1", "c1", {
          username: "Login_Name",
          password: "secret",
        }),
        env: bindings,
      } as Parameters<typeof login>[0]);
      expect(res.status).toBe(200);
      return {
        session: cookieValue(res, "session_token"),
        csrf: cookieValue(res, "csrf_token"),
      };
    }
    const cookie = (s: { session: string; csrf: string }) =>
      `session_token=${s.session}; csrf_token=${s.csrf}`;

    const first = await signIn();
    const saved = await onRequestPost({
      request: jsonPost(
        "/api/account/draftkings-username",
        cookie(first),
        first.csrf,
        { draftkings_username: "DK_Name" },
      ),
      env: bindings,
    } as Parameters<typeof onRequestPost>[0]);
    expect(saved.status).toBe(200);

    const out = await logout({
      request: jsonPost("/api/auth/logout", cookie(first), first.csrf, {}),
      env: bindings,
    } as Parameters<typeof logout>[0]);
    expect(out.status).toBe(200);

    const stale = await onRequestGet({
      request: new Request(`${ORIGIN}/x`, {
        headers: { Cookie: cookie(first) },
      }),
      env: bindings,
    } as Parameters<typeof onRequestGet>[0]);
    expect(stale.status).toBe(401);

    const second = await signIn();
    const res = await onRequestGet({
      request: new Request(`${ORIGIN}/x`, {
        headers: { Cookie: cookie(second) },
      }),
      env: bindings,
    } as Parameters<typeof onRequestGet>[0]);
    expect(await res.json()).toEqual({
      draftkings_username: "DK_Name",
      login_username: "Login_Name",
      effective_username: "DK_Name",
    });
  });
});
