import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

async function readSql(relativePath: string): Promise<string> {
  const fileUrl = new URL(relativePath, import.meta.url);
  return readFile(fileUrl, "utf8");
}

describe("auth schema migration contract", () => {
  it("defines required tables and columns", async () => {
    const coreSql = await readSql("../../../migrations/0001_auth_core.sql");
    const indexSql = await readSql("../../../migrations/0002_auth_indexes.sql");

    const sql = `${coreSql}\n${indexSql}`;

    expect(sql).toMatch(/CREATE TABLE(?: IF NOT EXISTS)? users/i);
    expect(sql).toMatch(/CREATE TABLE(?: IF NOT EXISTS)? sessions/i);
    expect(sql).toMatch(/CREATE TABLE(?: IF NOT EXISTS)? auth_audit_log/i);

    expect(sql).toContain("token_hash");
    expect(sql).toContain("must_change_password");
  });

  it("adds a nullable draftkings_username column and keeps it out of the session lookup", async () => {
    const sql = await readSql(
      "../../../migrations/0003_users_draftkings_username.sql",
    );
    expect(sql).toMatch(
      /ALTER TABLE users ADD COLUMN draftkings_username TEXT;/,
    );
    expect(sql).not.toMatch(/NOT NULL/i);

    const sessionAuth = await readSql("../sessionAuth.ts");
    const me = await readSql("../../api/auth/me.ts");
    expect(sessionAuth).not.toContain("draftkings_username");
    expect(me).not.toContain("draftkings_username");
  });

  it("adds a nullable, unique email column and keeps it out of the session lookup", async () => {
    const sql = await readSql("../../../migrations/0004_users_email.sql");
    expect(sql).toMatch(/ALTER TABLE users ADD COLUMN email TEXT;/);
    expect(sql).toMatch(
      /CREATE UNIQUE INDEX(?: IF NOT EXISTS)? idx_users_email ON users \(email\);/,
    );
    expect(sql).not.toMatch(/NOT NULL/i);

    const sessionAuth = await readSql("../sessionAuth.ts");
    const me = await readSql("../../api/auth/me.ts");
    expect(sessionAuth).not.toContain("email");
    expect(me).not.toContain("email");
  });
});
