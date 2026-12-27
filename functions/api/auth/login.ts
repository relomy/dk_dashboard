import { readJsonObject, stringField } from "../../_shared/requestBody";
import { jsonError } from "../../_shared/errors";
import { guardCsrf, guardOrigin } from "../../_shared/requestGuard";
import { verifyPassword } from "../../_shared/password";
import { requireSessionPepper } from "../../_shared/security";
import { asBoolean } from "../../_shared/sessionAuth";
import { headersWithCookies, jsonResponse } from "../../_shared/sessionCookies";
import { signIn } from "../../_shared/signIn";
import type { EnvBindings } from "../../_shared/types";
import { findUserByUsername } from "../../_shared/authRepo";

function nowIso(): string {
  return new Date().toISOString();
}

function tempPasswordExpired(
  user: { must_change_password: unknown; temp_password_expires_at: unknown },
  atIso: string,
): boolean {
  if (!asBoolean(user.must_change_password)) {
    return false;
  }

  const expiresAt =
    typeof user.temp_password_expires_at === "string"
      ? user.temp_password_expires_at
      : null;
  if (!expiresAt) {
    return false;
  }

  return expiresAt <= atIso;
}

function unauthorized(): Response {
  return jsonError(401, "unauthenticated", "Invalid username or password.");
}

export const onRequestPost: PagesFunction<EnvBindings> = async ({
  request,
  env,
}) => {
  const originCheck = guardOrigin(request, env);
  if (!originCheck.ok) {
    return originCheck.response;
  }

  const body = await readJsonObject(request);
  if (!body) {
    return jsonError(400, "invalid_request", "Invalid JSON body.");
  }

  const csrfCheck = guardCsrf(request, stringField(body, "csrf_token"));
  if (!csrfCheck.ok) {
    return csrfCheck.response;
  }

  const username =
    typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!username || !password) {
    return unauthorized();
  }

  const user = await findUserByUsername(env.AUTH_DB, username);
  if (!user) {
    return unauthorized();
  }

  const active = asBoolean(user.is_active);
  if (!active) {
    return unauthorized();
  }

  if (tempPasswordExpired(user, nowIso())) {
    return unauthorized();
  }

  const validPassword = await verifyPassword(password, user.password_hash);
  if (!validPassword) {
    return unauthorized();
  }

  const pepper = requireSessionPepper(env);
  if (!pepper.ok) {
    return jsonError(pepper.status, pepper.code, pepper.message);
  }

  const session = await signIn(request, env.AUTH_DB, pepper.value, user.id);

  return jsonResponse(
    {
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        must_change_password: asBoolean(user.must_change_password),
      },
    },
    headersWithCookies(session.setCookies),
  );
};
