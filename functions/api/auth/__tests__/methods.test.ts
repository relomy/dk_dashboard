import { describe, expect, it } from "vitest";

import { onRequestGet } from "../methods";
import type { EnvBindings } from "../../../_shared/types";

async function methods(env: Partial<EnvBindings>): Promise<unknown> {
  const response = await onRequestGet({
    request: new Request("https://dashboard.example/api/auth/methods"),
    env,
  } as Parameters<typeof onRequestGet>[0]);
  expect(response.headers.get("cache-control")).toBe("no-store");
  return response.json();
}

describe("GET /api/auth/methods", () => {
  it("offers only passwords while Access is off", async () => {
    await expect(methods({})).resolves.toEqual({
      password: true,
      access: false,
    });
  });

  it("offers Access as well once configured", async () => {
    await expect(
      methods({
        ACCESS_TEAM_DOMAIN: "https://example-team.cloudflareaccess.com",
        ACCESS_AUD: "aud-123",
      }),
    ).resolves.toEqual({ password: true, access: true });
  });
});
