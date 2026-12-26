import { writeAuditEvent } from "../../_shared/audit";
import { revokeSessionById } from "../../_shared/authRepo";
import { guardStateChangingSession } from "../../_shared/requestGuard";
import {
  clearSessionCookies,
  generateId,
  headersWithCookies,
  jsonResponse,
} from "../../_shared/sessionCookies";
import type { EnvBindings } from "../../_shared/types";

export const onRequestPost: PagesFunction<EnvBindings> = async ({
  request,
  env,
}) => {
  const auth = await guardStateChangingSession(request, env);
  if (!auth.ok) {
    return auth.response;
  }

  const nowIso = new Date().toISOString();
  await revokeSessionById(env.AUTH_DB, auth.session.sessionId, nowIso);
  await writeAuditEvent(env.AUTH_DB, {
    id: generateId("audit"),
    actorUserId: auth.session.userId,
    action: "logout",
    targetUserId: auth.session.userId,
    metadataJson: null,
    ipHash: null,
    userAgent: request.headers.get("user-agent"),
    createdAt: nowIso,
  });

  return jsonResponse(
    { ok: true },
    headersWithCookies(clearSessionCookies(request)),
  );
};
