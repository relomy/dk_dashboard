import { describe, expect, it } from "vitest";

import { onRequestGet, onRequestPost } from "../users";
import { NO_PASSWORD_HASH } from "../../../_shared/password";
import { call, createOwnerDb } from "./adminKit";

const access = {
  ACCESS_TEAM_DOMAIN: "https://example-team.cloudflareaccess.com",
  ACCESS_AUD: "aud-123",
};

interface Created {
  user: Record<string, unknown>;
  temporary_password: string | null;
}

const friend = { username: "friend", role: "friend" };

describe("/api/admin/users email and DraftKings username", () => {
  it("creates a User without a password when Access is on", async () => {
    const db = await createOwnerDb();
    const response = await call(onRequestPost, db, {
      env: access,
      body: {
        ...friend,
        email: " Friend@Example.com ",
        draftkings_username: " Dk_Name ",
      },
    });

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      user: {
        email: "friend@example.com",
        draftkings_username: "Dk_Name",
        must_change_password: false,
        temp_password_expires_at: null,
      },
      temporary_password: null,
    });
    expect(
      db.rows(
        "SELECT password_hash, must_change_password, temp_password_expires_at, email, draftkings_username FROM users WHERE username = 'friend'",
      ),
    ).toEqual([
      {
        password_hash: NO_PASSWORD_HASH,
        must_change_password: 0,
        temp_password_expires_at: null,
        email: "friend@example.com",
        draftkings_username: "Dk_Name",
      },
    ]);
  });

  it.each([
    ["Access is off", {}, { email: "friend@example.com" }],
    ["no email is given", access, {}],
    [
      "a temporary password is given",
      access,
      { email: "friend@example.com", temporary_password: "long-enough-value" },
    ],
  ])("creates a temporary password when %s", async (_name, env, extra) => {
    const db = await createOwnerDb();
    const response = await call(onRequestPost, db, {
      env,
      body: { ...friend, ...extra },
    });

    expect(response.status).toBe(201);
    const payload = await response.json<Created>();
    expect(payload.temporary_password).toEqual(expect.any(String));
    expect(payload.user.must_change_password).toBe(true);
    expect(payload.user.draftkings_username).toBeNull();
  });

  it("refuses an email another User has", async () => {
    const db = await createOwnerDb();
    const response = await call(onRequestPost, db, {
      body: { ...friend, email: "OWNER@example.com" },
    });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: {
        code: "email_in_use",
        message: "Another user already has that email.",
      },
    });
    expect(db.rows("SELECT id FROM users")).toHaveLength(1);
  });

  it.each([
    { email: "friend" },
    { email: 3 },
    { draftkings_username: "x".repeat(65) },
  ])("refuses %j", async (extra) => {
    const db = await createOwnerDb();
    const response = await call(onRequestPost, db, {
      body: { ...friend, ...extra },
    });
    expect(response.status).toBe(400);
  });

  it("lists both fields", async () => {
    const db = await createOwnerDb();
    const response = await call(onRequestGet, db);
    await expect(response.json()).resolves.toMatchObject({
      users: [{ email: "owner@example.com", draftkings_username: null }],
    });
  });
});
