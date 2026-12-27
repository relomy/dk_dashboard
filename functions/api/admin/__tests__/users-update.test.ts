import { beforeEach, describe, expect, it } from "vitest";

import { onRequestPost } from "../users-update";
import {
  addSession,
  addUser,
  type TestDb,
} from "../../../_shared/__tests__/sqliteD1Kit";
import { call, createOwnerDb } from "./adminKit";

let db: TestDb;

beforeEach(async () => {
  db = await createOwnerDb();
  addUser(db, { id: "u1", email: "friend@example.com" });
  await addSession(db, "s_friend", "u1");
});

const update = (body: Record<string, unknown>) =>
  call(onRequestPost, db, { body });

const liveSessions = () =>
  db
    .rows("SELECT id FROM sessions WHERE revoked_at IS NULL ORDER BY id")
    .map((row) => row.id);

const audit = () =>
  db.rows("SELECT action, target_user_id, metadata_json FROM auth_audit_log");

describe("POST /api/admin/users-update", () => {
  it("changes the email, signs the User out and audits no values", async () => {
    const response = await update({
      user_id: "u1",
      email: " New@Example.com",
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      user: {
        id: "u1",
        email: "new@example.com",
        draftkings_username: null,
      },
    });
    expect(liveSessions()).toEqual(["s_owner"]);
    expect(audit()).toEqual([
      {
        action: "admin_update_user",
        target_user_id: "u1",
        metadata_json:
          '{"email_changed":true,"draftkings_username_changed":false}',
      },
    ]);
  });

  it.each([null, ""])("clears the email with %j", async (email) => {
    await update({ user_id: "u1", email });
    expect(db.rows("SELECT email FROM users WHERE id = 'u1'")).toEqual([
      { email: null },
    ]);
    expect(liveSessions()).toEqual(["s_owner"]);
  });

  it("keeps sessions when only the DraftKings username changes", async () => {
    await update({ user_id: "u1", draftkings_username: "Dk_Name" });
    expect(
      db.rows("SELECT email, draftkings_username FROM users WHERE id = 'u1'"),
    ).toEqual([
      { email: "friend@example.com", draftkings_username: "Dk_Name" },
    ]);
    expect(liveSessions()).toEqual(["s_friend", "s_owner"]);
    expect(audit()[0]?.metadata_json).toBe(
      '{"email_changed":false,"draftkings_username_changed":true}',
    );
  });

  it("keeps sessions when a first email is added", async () => {
    db.exec("UPDATE users SET email = NULL WHERE id = 'u1'");
    await update({ user_id: "u1", email: "friend@example.com" });
    expect(liveSessions()).toEqual(["s_friend", "s_owner"]);
  });

  it("keeps the request's own session when the owner changes their email", async () => {
    await addSession(db, "s_owner_phone", "owner");
    await update({ user_id: "owner", email: "new@example.com" });
    expect(liveSessions()).toEqual(["s_friend", "s_owner"]);
  });

  it("accepts the User's own email again", async () => {
    const response = await update({
      user_id: "u1",
      email: "friend@example.com",
    });
    expect(response.status).toBe(200);
    expect(liveSessions()).toEqual(["s_friend", "s_owner"]);
  });

  it("refuses another User's email", async () => {
    const response = await update({
      user_id: "u1",
      email: "Owner@example.com",
    });
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "email_in_use" },
    });
    expect(audit()).toEqual([]);
  });

  it("reports a write that lost the race for an email as in use", async () => {
    const response = await call(onRequestPost, db, {
      body: { user_id: "u1", email: "new@example.com" },
      env: {
        AUTH_DB: {
          ...db.d1,
          batch: async () => {
            throw new Error(
              "D1_ERROR: UNIQUE constraint failed: users.email: SQLITE_CONSTRAINT",
            );
          },
        },
      },
    });
    expect(response.status).toBe(409);
  });

  it.each([
    [400, { user_id: "u1" }],
    [400, { email: "new@example.com" }],
    [400, { user_id: "u1", email: "nope" }],
    [400, { user_id: "u1", draftkings_username: 3 }],
    [404, { user_id: "missing", email: "new@example.com" }],
  ])("answers %i to %j", async (status, body) => {
    const response = await update(body);
    expect(response.status).toBe(status);
    expect(audit()).toEqual([]);
  });

  it.each([
    ["without a CSRF token", { csrf: false }],
    ["from another origin", { origin: "https://evil.example" }],
  ])("refuses a request %s", async (_name, options) => {
    const response = await call(onRequestPost, db, {
      body: { user_id: "u1", email: "new@example.com" },
      ...options,
    });
    expect(response.status).toBe(403);
    expect(audit()).toEqual([]);
  });

  it("is for owners only", async () => {
    db.exec("UPDATE users SET role = 'friend' WHERE id = 'owner'");
    const response = await update({ user_id: "u1", email: null });
    expect(response.status).toBe(403);
  });
});
