import { describe, expect, it } from "vitest";

import { onRequestPost as changePassword } from "../change-password";
import { onRequestPost as login } from "../login";
import { onRequestPost as createUser } from "../../admin/users";
import type { EnvBindings } from "../../../_shared/types";

// Each route keeps the order it has always used. These handlers stop before touching D1, so a
// bare env is enough and a reordered guard shows up as a different error.

const env = {} as EnvBindings;
const ownOrigin = "https://dashboard.example";
const url = "https://dashboard.example/api/x";

function post(
  body: string,
  headers: Record<string, string> = {},
): Parameters<typeof login>[0] {
  const request = new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
  return { request, env } as Parameters<typeof login>[0];
}

async function errorOf(response: Response | Promise<Response>) {
  const res = await response;
  const body = await res.json<{ error: { code: string; message: string } }>();
  return [res.status, body.error.code, body.error.message];
}

const origin = [403, "csrf_failed", "Invalid request origin."];
const csrf = [403, "csrf_failed", "Invalid CSRF token."];
const badJson = [400, "invalid_request", "Invalid JSON body."];

describe.each([
  ["login", login],
  ["change-password", changePassword],
])("%s guard order", (_name, handler) => {
  it("checks origin before reading the body", async () => {
    expect(
      await errorOf(handler(post("not json", { origin: "https://evil.test" }))),
    ).toEqual(origin);
  });

  it("checks origin before CSRF", async () => {
    expect(
      await errorOf(handler(post("{}", { origin: "https://evil.test" }))),
    ).toEqual(origin);
  });

  it("reads the body before checking CSRF", async () => {
    expect(
      await errorOf(handler(post("not json", { origin: ownOrigin }))),
    ).toEqual(badJson);
  });

  it("checks CSRF once origin and body are fine", async () => {
    expect(await errorOf(handler(post("{}", { origin: ownOrigin })))).toEqual(
      csrf,
    );
  });
});

describe("admin users guard order", () => {
  it("reads the body before checking origin", async () => {
    expect(
      await errorOf(
        createUser(post("not json", { origin: "https://evil.test" })),
      ),
    ).toEqual(badJson);
  });
});
