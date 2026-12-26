import { readJsonObject, stringField } from "../../_shared/requestBody";
import { jsonError } from "../../_shared/errors";
import { guardCsrf, guardOrigin } from "../../_shared/requestGuard";
import { verifyPassword } from "../../_shared/password";
import { requireSessionPepper } from "../../_shared/security";
import { asBoolean } from "../../_shared/sessionAuth";
import {
  generateId,
  headersWithCookies,
  issueSession,
  jsonResponse,
} from "../../_shared/sessionCookies";
import type { EnvBindings } from "../../_shared/types";
import {
  findUserByUsername,
  insertSession,
  pruneSessionsToLimit,
} from "../../_shared/authRepo";
import { writeAuditEvent } from "../../_shared/audit";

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

  const issuedAt = nowIso();
  const session = await issueSession(request, pepper.value);

  await insertSession(env.AUTH_DB, {
    id: session.id,
    userId: user.id,
    tokenHash: session.tokenHash,
    expiresAt: session.expiresAt,
    createdAt: issuedAt,
    rotatedFromSessionId: null,
    ipHash: null,
    userAgent: request.headers.get("user-agent"),
  });
  await pruneSessionsToLimit(env.AUTH_DB, user.id, 3, issuedAt);

  await env.AUTH_DB.prepare(
    "UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?",
  )
    .bind(issuedAt, issuedAt, user.id)
    .run();

  await writeAuditEvent(env.AUTH_DB, {
    id: generateId("audit"),
    actorUserId: user.id,
    action: "login_success",
    targetUserId: user.id,
    metadataJson: null,
    ipHash: null,
    userAgent: request.headers.get("user-agent"),
    createdAt: issuedAt,
  });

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
