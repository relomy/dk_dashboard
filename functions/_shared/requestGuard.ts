import { validateCsrfDoubleSubmit } from "./csrf";
import { jsonError } from "./errors";
import { validateStateChangingOrigin } from "./origin";
import {
  requireAuthenticatedSession,
  type SessionAuthResult,
} from "./sessionAuth";
import type { EnvBindings } from "./types";

export type GuardResult = { ok: true } | { ok: false; response: Response };

// What a state-changing request has to pass, in order: origin, CSRF double-submit, session.
// Handlers that need the JSON body for the CSRF token call the steps themselves, with the
// body read where their route has always read it.

export function guardOrigin(request: Request, env: EnvBindings): GuardResult {
  const check = validateStateChangingOrigin(request, env);
  return check.ok
    ? { ok: true }
    : {
        ok: false,
        response: jsonError(check.status, check.code, check.message),
      };
}

export function guardCsrf(
  request: Request,
  bodyToken?: string | null,
): GuardResult {
  const check = validateCsrfDoubleSubmit(request, {
    bodyToken: bodyToken ?? undefined,
  });
  return check.ok
    ? { ok: true }
    : {
        ok: false,
        response: jsonError(check.status, check.code, check.message),
      };
}

export function guardOriginAndCsrf(
  request: Request,
  env: EnvBindings,
  bodyToken?: string | null,
): GuardResult {
  const origin = guardOrigin(request, env);
  return origin.ok ? guardCsrf(request, bodyToken) : origin;
}

export async function guardStateChangingSession(
  request: Request,
  env: EnvBindings,
  bodyToken?: string | null,
): Promise<SessionAuthResult> {
  const checks = guardOriginAndCsrf(request, env, bodyToken);
  if (!checks.ok) {
    return checks;
  }
  return await requireAuthenticatedSession(request, env);
}
