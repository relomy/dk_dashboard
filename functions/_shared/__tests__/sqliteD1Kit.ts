// An in-memory SQLite database with the real migrations, behind the parts of D1 the handlers use.
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

import { hashSessionToken } from "../security";

const MIGRATIONS = new URL("../../../migrations/", import.meta.url);
export const PEPPER = "pepper_secret";

export function createDb() {
  const sqlite = new DatabaseSync(":memory:");
  for (const file of readdirSync(MIGRATIONS).toSorted()) {
    sqlite.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
  }

  const prepare = (sql: string) => ({
    bind: (...args: SQLInputValue[]) => ({
      first: async () => sqlite.prepare(sql).get(...args) ?? null,
      all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
      run: async () => sqlite.prepare(sql).run(...args),
    }),
  });

  const d1 = {
    prepare,
    // Like D1, a batch applies all its statements or none of them.
    async batch(statements: { run: () => Promise<unknown> }[]) {
      sqlite.exec("BEGIN");
      try {
        for (const statement of statements) {
          // oxlint-disable-next-line eslint/no-await-in-loop -- A batch runs in order.
          await statement.run();
        }
        sqlite.exec("COMMIT");
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  } as D1Database;

  return {
    d1,
    rows: (sql: string, ...args: SQLInputValue[]) =>
      sqlite
        .prepare(sql)
        .all(...args)
        .map((row) => structuredClone(row)),
    exec: (sql: string, ...args: SQLInputValue[]) =>
      sqlite.prepare(sql).run(...args),
  };
}

export type TestDb = ReturnType<typeof createDb>;

export function addUser(
  db: TestDb,
  user: {
    id: string;
    role?: "owner" | "friend";
    email?: string | null;
    active?: boolean;
    mustChange?: boolean;
    passwordHash?: string;
  },
): void {
  db.exec(
    `INSERT INTO users (id, username, password_hash, role, is_active, must_change_password,
      temp_password_expires_at, created_at, updated_at, email)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    user.id,
    user.id,
    user.passwordHash ?? "stored-hash",
    user.role ?? "friend",
    user.active === false ? 0 : 1,
    user.mustChange ? 1 : 0,
    user.mustChange ? "2999-01-01T00:00:00.000Z" : null,
    "2026-01-01T00:00:00.000Z",
    "2026-01-01T00:00:00.000Z",
    user.email ?? null,
  );
}

export async function addSession(
  db: TestDb,
  id: string,
  userId: string,
): Promise<void> {
  db.exec(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)",
    id,
    userId,
    await hashSessionToken(id, PEPPER),
    "2999-01-01T00:00:00.000Z",
    "2026-01-01T00:00:00.000Z",
  );
}
