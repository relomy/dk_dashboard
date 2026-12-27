// What every successful sign-in does, however the User proved who they are.
import { writeAuditEvent } from "./audit";
import { insertSession, pruneSessionsToLimit } from "./authRepo";
import { generateId, issueSession, type IssuedSession } from "./sessionCookies";

const SESSION_LIMIT = 3;

export async function signIn(
  request: Request,
  db: D1Database,
  pepper: string,
  userId: string,
  auditMetadata: Record<string, string> | null = null,
): Promise<IssuedSession> {
  const issuedAt = new Date().toISOString();
  const session = await issueSession(request, pepper);

  await insertSession(db, {
    id: session.id,
    userId,
    tokenHash: session.tokenHash,
    expiresAt: session.expiresAt,
    createdAt: issuedAt,
    rotatedFromSessionId: null,
    ipHash: null,
    userAgent: request.headers.get("user-agent"),
  });
  await pruneSessionsToLimit(db, userId, SESSION_LIMIT, issuedAt);

  await db
    .prepare("UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?")
    .bind(issuedAt, issuedAt, userId)
    .run();

  await writeAuditEvent(db, {
    id: generateId("audit"),
    actorUserId: userId,
    action: "login_success",
    targetUserId: userId,
    metadataJson: auditMetadata && JSON.stringify(auditMetadata),
    ipHash: null,
    userAgent: request.headers.get("user-agent"),
    createdAt: issuedAt,
  });

  return session;
}
