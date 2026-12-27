import { accessMode } from "../../_shared/access";
import { writeAuditEvent } from "../../_shared/audit";
import { createUser } from "../../_shared/authRepo";
import { readJsonObject, stringField } from "../../_shared/requestBody";
import { jsonError } from "../../_shared/errors";
import { hashPassword, NO_PASSWORD_HASH } from "../../_shared/password";
import { asBoolean } from "../../_shared/sessionAuth";
import type { EnvBindings } from "../../_shared/types";
import { parseDraftKingsUsername, parseEmail } from "../../_shared/userFields";
import {
  emailInUse,
  findEmailOwner,
  generateId,
  generateTempPassword,
  isUniqueViolation,
  plusHours,
  requireOwner,
} from "./_helpers";

function normalizeUsername(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().toLowerCase();
}

export const onRequestGet: PagesFunction<EnvBindings> = async ({
  request,
  env,
}) => {
  const owner = await requireOwner(request, env, { requireCsrf: false });
  if (!owner.ok) {
    return owner.response;
  }

  const rows = await env.AUTH_DB.prepare(
    "SELECT id, username, role, is_active, must_change_password, last_login_at, email, draftkings_username FROM users ORDER BY username ASC",
  )
    .bind()
    .all<{
      id: string;
      username: string;
      role: "owner" | "friend";
      is_active: number;
      must_change_password: number;
      last_login_at: string | null;
      email: string | null;
      draftkings_username: string | null;
    }>();

  return new Response(
    JSON.stringify({
      users: rows.results.map((row) => ({
        id: row.id,
        username: row.username,
        role: row.role,
        is_active: asBoolean(row.is_active),
        must_change_password: asBoolean(row.must_change_password),
        last_login_at: row.last_login_at,
        email: row.email ?? null,
        draftkings_username: row.draftkings_username ?? null,
      })),
    }),
    {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    },
  );
};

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

  const username = normalizeUsername(body.username);
  if (!username) {
    return jsonError(400, "invalid_request", "Username is required.");
  }

  const role =
    body.role === "owner" || body.role === "friend" ? body.role : null;
  if (!role) {
    return jsonError(400, "invalid_request", "Role must be owner or friend.");
  }

  const email = parseEmail(body.email ?? null);
  if (!email.ok) {
    return jsonError(400, "invalid_request", email.message);
  }
  const draftKings = parseDraftKingsUsername(body.draftkings_username ?? null);
  if (!draftKings.ok) {
    return jsonError(400, "invalid_request", draftKings.message);
  }

  const existing = await env.AUTH_DB.prepare(
    "SELECT id FROM users WHERE username = ?",
  )
    .bind(username)
    .first();
  if (existing) {
    return jsonError(409, "user_exists", "Username already exists.");
  }
  if (email.value && (await findEmailOwner(env.AUTH_DB, email.value))) {
    return emailInUse();
  }

  const nowIso = new Date().toISOString();
  // A User who can sign in through Access needs no password unless the owner sets one.
  const passwordless =
    email.value !== null &&
    (body.temporary_password ?? "") === "" &&
    accessMode(request, env).kind !== "off";
  let temporaryPassword: string | null = null;
  if (!passwordless) {
    temporaryPassword =
      typeof body.temporary_password === "string" &&
      body.temporary_password.length >= 12
        ? body.temporary_password
        : generateTempPassword();
  }
  const passwordHash =
    temporaryPassword === null
      ? NO_PASSWORD_HASH
      : await hashPassword(temporaryPassword);
  const userId = generateId("usr");
  const tempPasswordExpiresAt = passwordless ? null : plusHours(nowIso, 24);

  try {
    await createUser(env.AUTH_DB, {
      id: userId,
      username,
      passwordHash,
      role,
      isActive: true,
      mustChangePassword: !passwordless,
      tempPasswordExpiresAt,
      createdAt: nowIso,
      updatedAt: nowIso,
      email: email.value,
      draftkingsUsername: draftKings.value,
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return emailInUse();
    }
    throw error;
  }

  await writeAuditEvent(env.AUTH_DB, {
    id: generateId("audit"),
    actorUserId: owner.session.userId,
    action: "admin_create_user",
    targetUserId: userId,
    metadataJson: JSON.stringify({ role }),
    ipHash: null,
    userAgent: request.headers.get("user-agent"),
    createdAt: nowIso,
  });

  return new Response(
    JSON.stringify({
      user: {
        id: userId,
        username,
        role,
        is_active: true,
        must_change_password: !passwordless,
        temp_password_expires_at: tempPasswordExpiresAt,
        email: email.value,
        draftkings_username: draftKings.value,
      },
      temporary_password: temporaryPassword,
    }),
    {
      status: 201,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    },
  );
};
