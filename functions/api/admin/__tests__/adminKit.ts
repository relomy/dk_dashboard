// Owner requests against the SQLite-backed database.
import type { EnvBindings } from "../../../_shared/types";
import {
  addSession,
  addUser,
  createDb,
  PEPPER,
  type TestDb,
} from "../../../_shared/__tests__/sqliteD1Kit";

export async function createOwnerDb(): Promise<TestDb> {
  const db = createDb();
  addUser(db, { id: "owner", role: "owner", email: "owner@example.com" });
  await addSession(db, "s_owner", "owner");
  return db;
}

export async function call(
  handler: PagesFunction<EnvBindings>,
  db: TestDb,
  options: {
    body?: Record<string, unknown>;
    env?: Partial<EnvBindings>;
    csrf?: boolean;
    origin?: string;
  } = {},
): Promise<Response> {
  const { body, csrf = true, origin = "https://dashboard.example" } = options;
  const headers: Record<string, string> = {
    cookie: "session_token=s_owner; csrf_token=abc",
    origin,
  };
  if (csrf) {
    headers["x-csrf-token"] = "abc";
  }
  return handler({
    request: new Request("https://dashboard.example/api/admin/x", {
      method: body ? "POST" : "GET",
      headers,
      body: body && JSON.stringify(body),
    }),
    env: { AUTH_DB: db.d1, SESSION_PEPPER: PEPPER, ...options.env },
  } as Parameters<typeof handler>[0]);
}
