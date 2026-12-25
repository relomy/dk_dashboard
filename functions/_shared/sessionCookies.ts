import { buildCookie, readCookie } from "./cookies";
import { bytesToBase64Url, hashSessionToken } from "./security";
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from "./session";

export const CSRF_COOKIE = "csrf_token";

export function randomToken(bytes = 32): string {
  const tokenBytes = new Uint8Array(bytes);
  crypto.getRandomValues(tokenBytes);
  return bytesToBase64Url(tokenBytes);
}

export function generateId(prefix: string): string {
  return `${prefix}_${randomToken(16)}`;
}

export function jsonResponse(
  body: unknown,
  headers: Headers = new Headers(),
): Response {
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return new Response(JSON.stringify(body), { status: 200, headers });
}

function isSecure(request: Request): boolean {
  return new URL(request.url).protocol === "https:";
}

function sessionCookie(
  request: Request,
  token: string,
  maxAgeSeconds: number,
): string {
  return buildCookie(SESSION_COOKIE, token, {
    maxAgeSeconds,
    sameSite: "Lax",
    secure: isSecure(request),
    httpOnly: true,
  });
}

function csrfCookie(
  request: Request,
  token: string,
  maxAgeSeconds: number,
): string {
  return buildCookie(CSRF_COOKIE, token, {
    maxAgeSeconds,
    sameSite: "Lax",
    secure: isSecure(request),
    httpOnly: false,
  });
}

export function csrfCookieHeader(request: Request, token: string): string {
  return csrfCookie(request, token, SESSION_TTL_SECONDS);
}

export interface IssuedSession {
  id: string;
  token: string;
  tokenHash: string;
  expiresAt: string;
  csrfToken: string;
  setCookies: string[];
}

export async function issueSession(
  request: Request,
  pepper: string,
  now: () => number = Date.now,
): Promise<IssuedSession> {
  const token = randomToken(32);
  const csrfToken = randomToken(24);
  return {
    id: `sess_${randomToken(16)}`,
    token,
    tokenHash: await hashSessionToken(token, pepper),
    expiresAt: new Date(now() + SESSION_TTL_SECONDS * 1000).toISOString(),
    csrfToken,
    setCookies: [
      sessionCookie(request, token, SESSION_TTL_SECONDS),
      csrfCookie(request, csrfToken, SESSION_TTL_SECONDS),
    ],
  };
}

export function clearSessionCookies(request: Request): string[] {
  return [sessionCookie(request, "", 0), csrfCookie(request, "", 0)];
}

// Re-issues the browser's session cookie with a fresh max-age; null when the request has none.
export function slideSessionCookie(request: Request): string | null {
  const token = readCookie(request, SESSION_COOKIE);
  return token ? sessionCookie(request, token, SESSION_TTL_SECONDS) : null;
}

export function headersWithCookies(cookies: string[]): Headers {
  const headers = new Headers();
  for (const cookie of cookies) {
    headers.append("set-cookie", cookie);
  }
  return headers;
}
