import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import type { KeysFor } from "../../../_shared/access";
import { createAccessHandler } from "../../../_shared/accessSignIn";
import { NO_PASSWORD_HASH } from "../../../_shared/password";
import type { EnvBindings } from "../../../_shared/types";
import {
  AUDIENCE,
  createSigner,
  EMAIL,
  signToken,
  TEAM,
  tokenRequest,
} from "../../../_shared/__tests__/accessKit";
import {
  addUser,
  createDb,
  PEPPER,
  type TestDb,
} from "../../../_shared/__tests__/sqliteD1Kit";

const ORIGIN = "https://dashboard.example";

let signer: Awaited<ReturnType<typeof createSigner>>;
let db: TestDb;
let logged: string[];

beforeAll(async () => {
  signer = await createSigner();
});

beforeEach(() => {
  db = createDb();
  logged = [];
  for (const method of ["log", "warn", "error"] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logged.push(`${method} ${args.join(" ")}`);
    });
  }
});

afterEach(() => {
  expect(logged.join("\n")).not.toContain(EMAIL);
  vi.restoreAllMocks();
});

async function signInWith(
  options: {
    env?: Partial<EnvBindings>;
    token?: string | null;
    url?: string;
    keysFor?: KeysFor;
  } = {},
): Promise<Response> {
  const token =
    options.token === undefined
      ? await signToken(signer.privateKey)
      : options.token;
  const handler = createAccessHandler(options.keysFor ?? signer.keysFor);
  return handler({
    request: tokenRequest(token, options.url),
    env: {
      AUTH_DB: db.d1,
      SESSION_PEPPER: PEPPER,
      ACCESS_TEAM_DOMAIN: TEAM,
      ACCESS_AUD: AUDIENCE,
      ...options.env,
    },
  } as Parameters<typeof handler>[0]);
}

function expectFailure(response: Response, failure: string): void {
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe(
    `${ORIGIN}/login?access=${failure}`,
  );
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("set-cookie")).toBeNull();
  expect(db.rows("SELECT id FROM sessions")).toEqual([]);
}

const userRow = () =>
  db.rows(
    "SELECT password_hash, must_change_password, temp_password_expires_at FROM users",
  )[0];

describe("GET /api/auth/access", () => {
  it("starts a session for the User with the token's email", async () => {
    addUser(db, { id: "u1", email: EMAIL });
    const response = await signInWith({
      token: await signToken(signer.privateKey, {
        claims: { email: "Friend@Example.com" },
      }),
    });

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(`${ORIGIN}/`);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const cookies = response.headers.getSetCookie();
    expect(cookies[0]).toMatch(/^session_token=.+Max-Age=1209600.+HttpOnly/);
    expect(cookies[1]).toMatch(/^csrf_token=/);
    expect(db.rows("SELECT user_id FROM sessions")).toEqual([
      { user_id: "u1" },
    ]);
    expect(db.rows("SELECT action, metadata_json FROM auth_audit_log")).toEqual(
      [{ action: "login_success", metadata_json: '{"method":"access"}' }],
    );
    expect(userRow()).toMatchObject({ password_hash: "stored-hash" });
  });

  it("retires a temporary password that was never replaced", async () => {
    addUser(db, { id: "u1", email: EMAIL, mustChange: true });
    await signInWith();
    expect(userRow()).toEqual({
      password_hash: NO_PASSWORD_HASH,
      must_change_password: 0,
      temp_password_expires_at: null,
    });
  });

  it("keeps a password reset that lands during the sign-in", async () => {
    addUser(db, { id: "u1", email: EMAIL, mustChange: true });
    const prepare = db.d1.prepare.bind(db.d1);
    await signInWith({
      env: {
        AUTH_DB: {
          ...db.d1,
          prepare: (sql: string) => {
            if (sql.includes("INSERT INTO sessions")) {
              db.rows(
                "UPDATE users SET password_hash = 'reset-hash' RETURNING id",
              );
            }
            return prepare(sql);
          },
        },
      },
    });
    expect(userRow()).toMatchObject({
      password_hash: "reset-hash",
      must_change_password: 1,
    });
  });

  it("says Access is off when it is not configured", async () => {
    addUser(db, { id: "u1", email: EMAIL });
    expectFailure(
      await signInWith({
        env: { ACCESS_TEAM_DOMAIN: undefined, ACCESS_AUD: undefined },
      }),
      "off",
    );
  });

  it("refuses a request without a token", async () => {
    addUser(db, { id: "u1", email: EMAIL });
    expectFailure(await signInWith({ token: null }), "failed");
    expect(logged).toEqual(["warn ACCESS_DENIED reason=no token"]);
  });

  it("refuses a token for another application", async () => {
    addUser(db, { id: "u1", email: EMAIL });
    const token = await signToken(signer.privateKey, { audience: "other" });
    expectFailure(await signInWith({ token }), "failed");
  });

  it("is unavailable when the keys cannot be fetched", async () => {
    const response = await signInWith({
      keysFor: () => () => {
        throw new Error("fetch failed");
      },
    });
    expectFailure(response, "unavailable");
    expect(logged).toEqual([
      "error ACCESS_KEYS_UNAVAILABLE reason=fetch failed",
    ]);
  });

  it("is unavailable without SESSION_PEPPER", async () => {
    addUser(db, { id: "u1", email: EMAIL });
    expectFailure(
      await signInWith({ env: { SESSION_PEPPER: undefined } }),
      "unavailable",
    );
    expect(logged).toHaveLength(1);
  });

  it("is unavailable when the database fails", async () => {
    const response = await signInWith({
      env: {
        AUTH_DB: {
          ...db.d1,
          prepare: () => {
            throw new Error("D1 unavailable");
          },
        },
      },
    });
    expectFailure(response, "unavailable");
  });

  it("does not create a User for an unknown email", async () => {
    expectFailure(await signInWith(), "not_set_up");
    expect(db.rows("SELECT id FROM users")).toEqual([]);
  });

  it("refuses an inactive User and leaves them unchanged", async () => {
    addUser(db, { id: "u1", email: EMAIL, active: false, mustChange: true });
    expectFailure(await signInWith(), "not_set_up");
    expect(userRow()).toMatchObject({ must_change_password: 1 });
  });

  it("signs in the development email on localhost without a token", async () => {
    addUser(db, { id: "u1", email: EMAIL });
    const response = await signInWith({
      token: null,
      url: "http://localhost:8788/api/auth/access",
      env: {
        ACCESS_TEAM_DOMAIN: undefined,
        ACCESS_AUD: undefined,
        ACCESS_DEV_EMAIL: EMAIL,
      },
    });
    expect(response.headers.get("location")).toBe("http://localhost:8788/");
    expect(response.headers.getSetCookie()).toHaveLength(2);
  });

  it("keeps the page asked for when sign-in fails", async () => {
    const response = await signInWith({
      url: `${ORIGIN}/api/auth/access?next=${encodeURIComponent("/history?a=1&b=2")}`,
    });
    expect(response.headers.get("location")).toBe(
      `${ORIGIN}/login?access=not_set_up&next=%2Fhistory%3Fa%3D1%26b%3D2`,
    );
  });

  const nextLocation = async (next: string) => {
    addUser(db, { id: "u1", email: EMAIL });
    const response = await signInWith({
      url: `${ORIGIN}/api/auth/access?next=${encodeURIComponent(next)}`,
    });
    return response.headers.get("location");
  };

  it.each([
    ["/history?sport=nfl#top", `${ORIGIN}/history?sport=nfl#top`],
    ["/.//evil.com", `${ORIGIN}//evil.com`],
  ])("returns to %s on this site", async (next, location) => {
    await expect(nextLocation(next)).resolves.toBe(location);
  });

  it.each([
    "",
    "history",
    "//evil.com",
    "/\\evil.com",
    "/\t/evil.com",
    "https://evil.com",
    "/api/auth/logout",
    "/x/../api/latest",
    "/login",
    "/login?access=off",
  ])("goes home instead of to %j", async (next) => {
    await expect(nextLocation(next)).resolves.toBe(`${ORIGIN}/`);
  });
});
