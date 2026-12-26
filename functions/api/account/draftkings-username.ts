import { auditEventStatement } from "../../_shared/audit";
import { jsonError } from "../../_shared/errors";
import {
  guardOrigin,
  guardStateChangingSession,
} from "../../_shared/requestGuard";
import { readJsonObject, stringField } from "../../_shared/requestBody";
import { requireAuthenticatedSession } from "../../_shared/sessionAuth";
import { generateId, jsonResponse } from "../../_shared/sessionCookies";
import type { EnvBindings } from "../../_shared/types";

const MAX_DRAFTKINGS_USERNAME_LENGTH = 64;

interface DraftKingsUsernameRow {
  draftkings_username: string | null;
}

function payload(loginName: string, saved: string | null) {
  return {
    draftkings_username: saved,
    login_username: loginName,
    effective_username: saved ?? loginName,
  };
}

export const onRequestGet: PagesFunction<EnvBindings> = async ({
  request,
  env,
}) => {
  const auth = await requireAuthenticatedSession(request, env);
  if (!auth.ok) {
    return auth.response;
  }

  const row = await env.AUTH_DB.prepare(
    "SELECT draftkings_username FROM users WHERE id = ?",
  )
    .bind(auth.session.userId)
    .first<DraftKingsUsernameRow>();

  return jsonResponse(
    payload(auth.session.username, row?.draftkings_username ?? null),
  );
};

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

  const auth = await guardStateChangingSession(
    request,
    env,
    stringField(body, "csrf_token"),
  );
  if (!auth.ok) {
    return auth.response;
  }

  const raw = body.draftkings_username;
  if (raw !== null && typeof raw !== "string") {
    return jsonError(
      400,
      "invalid_request",
      "DraftKings username must be a string or null.",
    );
  }
  const trimmed = raw === null ? "" : raw.trim();
  if (Array.from(trimmed).length > MAX_DRAFTKINGS_USERNAME_LENGTH) {
    return jsonError(
      400,
      "invalid_request",
      `DraftKings username must be at most ${MAX_DRAFTKINGS_USERNAME_LENGTH} characters.`,
    );
  }
  const saved = trimmed === "" ? null : trimmed;

  const nowIso = new Date().toISOString();
  // One batch, so the name is never saved without its audit event.
  await env.AUTH_DB.batch([
    env.AUTH_DB.prepare(
      "UPDATE users SET draftkings_username = ?, updated_at = ? WHERE id = ?",
    ).bind(saved, nowIso, auth.session.userId),
    auditEventStatement(env.AUTH_DB, {
      id: generateId("audit"),
      actorUserId: auth.session.userId,
      action: "draftkings_username_change",
      targetUserId: auth.session.userId,
      metadataJson: JSON.stringify({ cleared: saved === null }),
      ipHash: null,
      userAgent: request.headers.get("user-agent"),
      createdAt: nowIso,
    }),
  ]);

  return jsonResponse(payload(auth.session.username, saved));
};
