import { jsonError } from "../../_shared/errors";
import { guardOriginAndCsrf } from "../../_shared/requestGuard";
import {
  requireAuthenticatedSession,
  type AuthenticatedSession,
} from "../../_shared/sessionAuth";
import type { EnvBindings } from "../../_shared/types";

export { generateId } from "../../_shared/sessionCookies";

export type OwnerGuardResult =
  | { ok: true; session: AuthenticatedSession }
  | { ok: false; response: Response };

export function generateTempPassword(length = 18): string {
  const alphabet =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let password = "";
  for (const byte of bytes) {
    password += alphabet[byte % alphabet.length];
  }
  return password;
}

export async function requireOwner(
  request: Request,
  env: EnvBindings,
  options: { csrfBodyToken?: string | null; requireCsrf?: boolean } = {},
): Promise<OwnerGuardResult> {
  if (options.requireCsrf ?? true) {
    const checks = guardOriginAndCsrf(request, env, options.csrfBodyToken);
    if (!checks.ok) {
      return checks;
    }
  }

  const auth = await requireAuthenticatedSession(request, env);
  if (!auth.ok) {
    return { ok: false, response: auth.response };
  }

  if (auth.session.role !== "owner") {
    return {
      ok: false,
      response: jsonError(403, "forbidden", "Owner access required."),
    };
  }

  return {
    ok: true,
    session: auth.session,
  };
}

export function plusHours(isoNow: string, hours: number): string {
  return new Date(
    new Date(isoNow).getTime() + hours * 60 * 60 * 1000,
  ).toISOString();
}

export function emailInUse(): Response {
  return jsonError(409, "email_in_use", "Another user already has that email.");
}

export async function findEmailOwner(
  db: D1Database,
  email: string,
): Promise<string | null> {
  const row = await db
    .prepare("SELECT id FROM users WHERE email = ?")
    .bind(email)
    .first<{ id: string }>();
  return row?.id ?? null;
}

/** The write lost a race for an email; `users.email` is the only column these writes can collide on. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.message.includes("UNIQUE constraint failed: users.email")
  );
}
