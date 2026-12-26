import { describe, expect, it } from "vitest";
import {
  clearSessionCookies,
  generateId,
  headersWithCookies,
  issueSession,
  jsonResponse,
  randomToken,
  slideSessionCookie,
} from "../sessionCookies";
import { SESSION_TTL_SECONDS } from "../session";

const https = (headers: Record<string, string> = {}) =>
  new Request("https://example.com/x", { headers });

describe("sessionCookies", () => {
  it("makes base64url tokens of the requested size", () => {
    expect(randomToken(24)).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(randomToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(generateId("audit")).toMatch(/^audit_[A-Za-z0-9_-]{22}$/);
  });

  it("issues a session with an injected clock and both cookies", async () => {
    const issued = await issueSession(https(), "pepper", () => 0);
    expect(issued.expiresAt).toBe(
      new Date(SESSION_TTL_SECONDS * 1000).toISOString(),
    );
    expect(issued.id).toMatch(/^sess_/);
    expect(issued.setCookies).toEqual([
      `session_token=${issued.token}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; SameSite=Lax; HttpOnly; Secure`,
      `csrf_token=${issued.csrfToken}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; SameSite=Lax; Secure`,
    ]);
  });

  it("omits Secure over http", async () => {
    const issued = await issueSession(
      new Request("http://localhost/x"),
      "pepper",
    );
    expect(issued.setCookies.join()).not.toContain("Secure");
  });

  it("clears both cookies", () => {
    expect(clearSessionCookies(https())).toEqual([
      "session_token=; Path=/; Max-Age=0; SameSite=Lax; HttpOnly; Secure",
      "csrf_token=; Path=/; Max-Age=0; SameSite=Lax; Secure",
    ]);
  });

  it("slides the session cookie only when the request has one", () => {
    expect(slideSessionCookie(https())).toBeNull();
    expect(slideSessionCookie(https({ cookie: "session_token=abc" }))).toBe(
      `session_token=abc; Path=/; Max-Age=${SESSION_TTL_SECONDS}; SameSite=Lax; HttpOnly; Secure`,
    );
  });

  it("builds no-store JSON responses with set-cookie headers", async () => {
    const res = jsonResponse({ ok: true }, headersWithCookies(["a=1", "b=2"]));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("content-type")).toBe(
      "application/json; charset=utf-8",
    );
    expect(res.headers.getSetCookie()).toEqual(["a=1", "b=2"]);
    expect(await res.json()).toEqual({ ok: true });
  });
});
