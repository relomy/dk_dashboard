import { auditEventStatement } from "../../_shared/audit";
import { findUserByEmail } from "../../_shared/authRepo";
import { jsonError } from "../../_shared/errors";
import { readJsonObject, stringField } from "../../_shared/requestBody";
import { jsonResponse } from "../../_shared/sessionCookies";
import type { EnvBindings } from "../../_shared/types";
import { parseDraftKingsUsername, parseEmail } from "../../_shared/userFields";
import {
  emailInUse,
  generateId,
  isUniqueViolation,
  requireOwner,
} from "./_helpers";

export const onRequestPost: PagesFunction<EnvBindings> = async ({
  request,
  env,
}) => {
  const body = await readJsonObject(request);
  if (!body) {
    return jsonError(400, "invalid_request", "Invalid JSON body.");
  }

  const owner = await requireOwner(request, env, {
    csrfBodyToken: stringField(body, "csrf_token"),
  });
  if (!owner.ok) {
    return owner.response;
  }

  const userId = typeof body.user_id === "string" ? body.user_id.trim() : "";
  if (!userId) {
    return jsonError(400, "invalid_request", "user_id is required.");
  }

  // A missing key leaves its field as it is.
  const email = body.email === undefined ? null : parseEmail(body.email);
  const draftKings =
    body.draftkings_username === undefined
      ? null
      : parseDraftKingsUsername(body.draftkings_username);
  if (!email && !draftKings) {
    return jsonError(
      400,
      "invalid_request",
      "email or draftkings_username is required.",
    );
  }
  if (email && !email.ok) {
    return jsonError(400, "invalid_request", email.message);
  }
  if (draftKings && !draftKings.ok) {
    return jsonError(400, "invalid_request", draftKings.message);
  }

  const target = await env.AUTH_DB.prepare(
    "SELECT id, email, draftkings_username FROM users WHERE id = ?",
  )
    .bind(userId)
    .first<{
      id: string;
      email: string | null;
      draftkings_username: string | null;
    }>();
  if (!target) {
    return jsonError(404, "not_found", "User not found.");
  }

  if (email?.value) {
    const holder = await findUserByEmail(env.AUTH_DB, email.value);
    if (holder && holder.id !== userId) {
      return emailInUse();
    }
  }

  const nextEmail = email ? email.value : target.email;
  const nextDraftKings = draftKings
    ? draftKings.value
    : target.draftkings_username;
  const emailChanged = nextEmail !== target.email;
  const columns: [string, string | null][] = [];
  if (email) {
    columns.push(["email", nextEmail]);
  }
  if (draftKings) {
    columns.push(["draftkings_username", nextDraftKings]);
  }

  const nowIso = new Date().toISOString();
  const statements = [
    env.AUTH_DB.prepare(
      `UPDATE users SET ${columns.map(([name]) => `${name} = ?`).join(", ")}, updated_at = ? WHERE id = ?`,
    ).bind(...columns.map(([, value]) => value), nowIso, userId),
    auditEventStatement(env.AUTH_DB, {
      id: generateId("audit"),
      actorUserId: owner.session.userId,
      action: "admin_update_user",
      targetUserId: userId,
      metadataJson: JSON.stringify({
        email_changed: emailChanged,
        draftkings_username_changed:
          nextDraftKings !== target.draftkings_username,
      }),
      ipHash: null,
      userAgent: request.headers.get("user-agent"),
      createdAt: nowIso,
    }),
  ];
  // Whoever held the old address is signed out; the request's own session stays.
  if (emailChanged && target.email !== null) {
    statements.push(
      env.AUTH_DB.prepare(
        "UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL AND id != ?",
      ).bind(nowIso, userId, owner.session.sessionId),
    );
  }

  try {
    await env.AUTH_DB.batch(statements);
  } catch (error) {
    if (isUniqueViolation(error)) {
      return emailInUse();
    }
    throw error;
  }

  return jsonResponse({
    user: {
      id: userId,
      email: nextEmail,
      draftkings_username: nextDraftKings,
    },
  });
};
