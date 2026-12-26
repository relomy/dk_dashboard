import { writeAuditEvent } from "../../_shared/audit";
import {
  insertSession,
  revokeAllSessionsForUser,
} from "../../_shared/authRepo";
import { readJsonObject, stringField } from "../../_shared/requestBody";
import { jsonError } from "../../_shared/errors";
import { guardCsrf, guardOrigin } from "../../_shared/requestGuard";
import { hashPassword, verifyPassword } from "../../_shared/password";
import { requireSessionPepper } from "../../_shared/security";
import { requireAuthenticatedSession } from "../../_shared/sessionAuth";
import {
  generateId,
  headersWithCookies,
  issueSession,
  jsonResponse,
} from "../../_shared/sessionCookies";
import type { EnvBindings } from "../../_shared/types";

const MIN_PASSWORD_LENGTH = 12;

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

  const auth = await requireAuthenticatedSession(request, env);
  if (!auth.ok) {
    return auth.response;
  }

  const newPassword =
    typeof body.new_password === "string" ? body.new_password : "";
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return jsonError(
      400,
      "invalid_request",
      "New password must be at least 12 characters.",
    );
  }

  if (!auth.session.mustChangePassword) {
    const currentPassword =
      typeof body.current_password === "string" ? body.current_password : "";
    if (!currentPassword) {
      return jsonError(400, "invalid_request", "Current password is required.");
    }

    const validCurrentPassword = await verifyPassword(
      currentPassword,
      auth.session.passwordHash,
    );
    if (!validCurrentPassword) {
      return jsonError(
        401,
        "unauthenticated",
        "Current password is incorrect.",
      );
    }
  }

  const pepper = requireSessionPepper(env);
  if (!pepper.ok) {
    return jsonError(pepper.status, pepper.code, pepper.message);
  }

  const nowIso = new Date().toISOString();
  const newPasswordHash = await hashPassword(newPassword);
  await env.AUTH_DB.prepare(
    `UPDATE users SET password_hash = ?, must_change_password = 0, temp_password_expires_at = NULL, updated_at = ? WHERE id = ?`,
  )
    .bind(newPasswordHash, nowIso, auth.session.userId)
    .run();

  await revokeAllSessionsForUser(env.AUTH_DB, auth.session.userId, nowIso);

  const session = await issueSession(request, pepper.value);

  await insertSession(env.AUTH_DB, {
    id: session.id,
    userId: auth.session.userId,
    tokenHash: session.tokenHash,
    expiresAt: session.expiresAt,
    createdAt: nowIso,
    rotatedFromSessionId: auth.session.sessionId,
    ipHash: null,
    userAgent: request.headers.get("user-agent"),
  });

  await writeAuditEvent(env.AUTH_DB, {
    id: generateId("audit"),
    actorUserId: auth.session.userId,
    action: "password_change",
    targetUserId: auth.session.userId,
    metadataJson: null,
    ipHash: null,
    userAgent: request.headers.get("user-agent"),
    createdAt: nowIso,
  });

  return jsonResponse({ ok: true }, headersWithCookies(session.setCookies));
};
