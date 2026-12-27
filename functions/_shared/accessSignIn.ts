// GET /api/auth/access. A browser navigates here, so every outcome is a redirect.
import {
  accessMode,
  verifyAccessToken,
  type AccessMode,
  type KeysFor,
} from "./access";
import { findUserByEmail, retireTemporaryPassword } from "./authRepo";
import { requireSessionPepper } from "./security";
import { asBoolean } from "./sessionAuth";
import { headersWithCookies } from "./sessionCookies";
import { signIn } from "./signIn";
import type { EnvBindings } from "./types";

type Failure = "off" | "failed" | "unavailable" | "not_set_up";

function redirect(location: URL, cookies: string[] = []): Response {
  const headers = headersWithCookies(cookies);
  headers.set("location", location.href);
  headers.set("cache-control", "no-store");
  return new Response(null, { status: 303, headers });
}

function backToLogin(request: Request, failure: Failure): Response {
  const login = new URL(`/login?access=${failure}`, request.url);
  const { pathname, search, hash } = destination(request);
  const next = `${pathname}${search}${hash}`;
  if (next !== "/") {
    login.searchParams.set("next", next);
  }
  return redirect(login);
}

/** The page asked for, when it is a page of this site; the home page otherwise. */
function destination(request: Request): URL {
  const { origin, searchParams } = new URL(request.url);
  const home = new URL("/", origin);
  const next = searchParams.get("next");
  if (!next?.startsWith("/")) {
    return home;
  }

  let target: URL;
  try {
    target = new URL(next, origin);
  } catch {
    return home;
  }

  const { pathname } = target;
  return target.origin === origin &&
    !pathname.startsWith("/api/") &&
    pathname !== "/login"
    ? target
    : home;
}

async function signInByEmail(
  request: Request,
  env: EnvBindings,
  keysFor: KeysFor,
  mode: Exclude<AccessMode, { kind: "off" }>,
): Promise<Response> {
  let email: string;
  if (mode.kind === "local") {
    email = mode.email;
  } else {
    const outcome = await verifyAccessToken(request, mode, keysFor);
    if (outcome.status === "denied") {
      console.warn(`ACCESS_DENIED reason=${outcome.reason}`);
      return backToLogin(request, "failed");
    }
    if (outcome.status === "keys-unavailable") {
      console.error(`ACCESS_KEYS_UNAVAILABLE reason=${outcome.reason}`);
      return backToLogin(request, "unavailable");
    }
    ({ email } = outcome);
  }

  const pepper = requireSessionPepper(env);
  if (!pepper.ok) {
    console.error(`ACCESS_UNAVAILABLE reason=${pepper.message}`);
    return backToLogin(request, "unavailable");
  }

  const user = await findUserByEmail(env.AUTH_DB, email);
  if (!user || !asBoolean(user.is_active)) {
    return backToLogin(request, "not_set_up");
  }

  const session = await signIn(request, env.AUTH_DB, pepper.value, user.id, {
    method: "access",
  });
  if (asBoolean(user.must_change_password)) {
    await retireTemporaryPassword(
      env.AUTH_DB,
      user.id,
      user.password_hash,
      new Date().toISOString(),
    );
  }

  return redirect(destination(request), session.setCookies);
}

export function createAccessHandler(
  keysFor: KeysFor,
): PagesFunction<EnvBindings> {
  return async ({ request, env }) => {
    const mode = accessMode(request, env);
    if (mode.kind === "off") {
      return backToLogin(request, "off");
    }

    try {
      return await signInByEmail(request, env, keysFor, mode);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.error(`ACCESS_UNAVAILABLE reason=${reason}`);
      return backToLogin(request, "unavailable");
    }
  };
}
