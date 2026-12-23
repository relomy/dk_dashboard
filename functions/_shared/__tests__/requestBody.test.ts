import { describe, expect, it } from "vitest";

import { onRequestPost as changePassword } from "../../api/auth/change-password";
import { onRequestPost as login } from "../../api/auth/login";
import { onRequestPost as createUser } from "../../api/admin/users";
import { onRequestPost as deactivate } from "../../api/admin/users-deactivate";
import { onRequestPost as reactivate } from "../../api/admin/users-reactivate";
import { onRequestPost as resetPassword } from "../../api/admin/users-reset-password";
import { readJsonObject, stringField } from "../requestBody";

type Handler = typeof login;

const handlers: Array<[string, Handler]> = [
  ["login", login],
  ["change-password", changePassword],
  ["users", createUser],
  ["users-deactivate", deactivate],
  ["users-reactivate", reactivate],
  ["users-reset-password", resetPassword],
];

const env = {
  AUTH_DB: {},
  SESSION_PEPPER: "pepper_secret",
  ALLOWED_ORIGINS: "https://preview.dashboard.pages.dev",
};

function post(
  rawBody: string,
  withCsrfHeader = false,
  origin = "https://preview.dashboard.pages.dev",
): Request {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    Origin: origin,
    Cookie: "csrf_token=abc",
  };
  if (withCsrfHeader) {
    headers["X-CSRF-Token"] = "abc";
  }
  return new Request("https://dashboard.example/api/x", {
    method: "POST",
    headers,
    body: rawBody,
  });
}

describe.each(handlers)("%s request body", (_name, handler) => {
  it.each(["null", "[]", '"text"', "42", "{"])(
    "answers 400 invalid_request for body %s",
    async (raw) => {
      const response = await handler({
        request: post(raw),
        env,
      } as Parameters<Handler>[0]);
      expect(response.status).toBe(400);
      expect(JSON.stringify(await response.json())).toContain(
        "invalid_request",
      );
    },
  );

  it("treats a non-string csrf_token as missing", async () => {
    const response = await handler({
      request: post(JSON.stringify({ csrf_token: 1 })),
      env,
    } as Parameters<Handler>[0]);
    expect(response.status).toBe(403);
    expect(JSON.stringify(await response.json())).toContain("csrf_failed");
  });

  it("still accepts a valid header token when the body csrf_token is not a string", async () => {
    const response = await handler({
      request: post(JSON.stringify({ csrf_token: 1 }), true),
      env,
    } as Parameters<Handler>[0]);
    expect(response.status).toBe(401);
    expect(JSON.stringify(await response.json())).not.toContain("csrf_failed");
  });
});

describe.each(handlers.slice(2))(
  "%s body check before origin check",
  (_name, handler) => {
    it("answers 400 for a non-object body even from a disallowed origin", async () => {
      const response = await handler({
        request: post("null", false, "https://evil.example"),
        env,
      } as Parameters<Handler>[0]);
      expect(response.status).toBe(400);
    });

    it("rejects a disallowed origin once the body is an object", async () => {
      const response = await handler({
        request: post("{}", false, "https://evil.example"),
        env,
      } as Parameters<Handler>[0]);
      expect(response.status).toBe(403);
    });
  },
);

describe("readJsonObject", () => {
  it("returns an object body", async () => {
    expect(await readJsonObject(post('{"a":1}'))).toEqual({ a: 1 });
  });

  it("returns null for non-objects", async () => {
    expect(await readJsonObject(post("null"))).toBeNull();
    expect(await readJsonObject(post("[1]"))).toBeNull();
  });
});

describe("stringField", () => {
  it("returns strings only", () => {
    expect(stringField({ a: "x" }, "a")).toBe("x");
    expect(stringField({ a: 1 }, "a")).toBeUndefined();
    expect(stringField({}, "a")).toBeUndefined();
  });
});
