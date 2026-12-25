import { describe, expect, it } from "vitest";
import {
  guardCsrf,
  guardOrigin,
  guardOriginAndCsrf,
  guardStateChangingSession,
} from "../requestGuard";
import type { EnvBindings } from "../types";

const env = {} as EnvBindings;

function post(headers: Record<string, string> = {}): Request {
  return new Request("https://example.com/api", {
    method: "POST",
    headers: { origin: "https://example.com", ...headers },
  });
}

async function codeOf(result: { ok: boolean; response?: Response }) {
  expect(result.ok).toBe(false);
  const body = await result.response!.json<{ error: { code: string } }>();
  return [result.response!.status, body.error.code];
}

describe("requestGuard", () => {
  it("accepts a same-origin request and rejects a foreign one", async () => {
    expect(guardOrigin(post(), env)).toEqual({ ok: true });
    const foreign = guardOrigin(post({ origin: "https://evil.example" }), env);
    expect((await codeOf(foreign))[0]).toBe(403);
  });

  it("accepts the CSRF header or body token matching the cookie", () => {
    const cookie = "csrf_token=t1";
    expect(guardCsrf(post({ cookie, "x-csrf-token": "t1" }))).toEqual({
      ok: true,
    });
    expect(guardCsrf(post({ cookie }), "t1")).toEqual({ ok: true });
  });

  it("rejects a missing or mismatched CSRF token", async () => {
    expect(await codeOf(guardCsrf(post({ cookie: "csrf_token=t1" })))).toEqual([
      403,
      "csrf_failed",
    ]);
    expect(
      await codeOf(guardCsrf(post({ cookie: "csrf_token=t1" }), "t2")),
    ).toEqual([403, "csrf_failed"]);
  });

  it("checks origin before CSRF", async () => {
    const result = guardOriginAndCsrf(
      post({ origin: "https://evil.example" }),
      env,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const body = await result.response.json<{
        error: { message: string };
      }>();
      expect(body.error.message).toBe("Invalid request origin.");
    }
  });

  it("stops before the session lookup when a check fails", async () => {
    const result = await guardStateChangingSession(post(), env);
    expect(await codeOf(result)).toEqual([403, "csrf_failed"]);
  });

  it("reaches the session lookup once origin and CSRF pass", async () => {
    const result = await guardStateChangingSession(
      post({ cookie: "csrf_token=t1", "x-csrf-token": "t1" }),
      env,
    );
    expect(await codeOf(result)).toEqual([401, "unauthenticated"]);
  });
});
