import { generateKeyPair } from "jose";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { accessMode, remoteKeysFor, verifyAccessToken } from "../access";
import {
  AUDIENCE,
  createSigner,
  EMAIL,
  signToken,
  TEAM,
  tokenRequest,
} from "./accessKit";

const settings = { teamDomain: TEAM, audience: AUDIENCE };
const both = { ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUDIENCE };

afterEach(() => vi.restoreAllMocks());

describe("accessMode", () => {
  const deployed = new Request("https://dashboard.example/api/auth/access");
  const local = new Request("http://localhost:8788/api/auth/access");

  it("is off with nothing configured", () => {
    expect(accessMode(deployed, {})).toEqual({ kind: "off" });
  });

  it("is access with both settings, trimmed", () => {
    expect(
      accessMode(deployed, {
        ACCESS_TEAM_DOMAIN: ` ${TEAM}\n`,
        ACCESS_AUD: ` ${AUDIENCE} `,
      }),
    ).toEqual({ kind: "access", ...settings });
  });

  it.each([
    ["ACCESS_AUD", { ACCESS_TEAM_DOMAIN: TEAM }],
    ["ACCESS_TEAM_DOMAIN", { ACCESS_AUD: AUDIENCE }],
    ["ACCESS_TEAM_DOMAIN", { ...both, ACCESS_TEAM_DOMAIN: `${TEAM}/` }],
    ["ACCESS_TEAM_DOMAIN", { ...both, ACCESS_TEAM_DOMAIN: `${TEAM}/x` }],
    [
      "ACCESS_TEAM_DOMAIN",
      { ...both, ACCESS_TEAM_DOMAIN: "http://a.cloudflareaccess.com" },
    ],
    [
      "ACCESS_TEAM_DOMAIN",
      { ...both, ACCESS_TEAM_DOMAIN: "https://A.cloudflareaccess.com" },
    ],
    [
      "ACCESS_TEAM_DOMAIN",
      {
        ...both,
        ACCESS_TEAM_DOMAIN: "https://a.cloudflareaccess.com.example.com",
      },
    ],
  ])("is off and names %s when it is missing or malformed", (name, env) => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(accessMode(local, { ...env, ACCESS_DEV_EMAIL: EMAIL })).toEqual({
      kind: "off",
    });
    expect(error.mock.calls).toEqual([
      [`ACCESS_MISCONFIGURED setting=${name}`],
    ]);
  });

  it.each(["http://localhost:8788/x", "http://127.0.0.1:8788/x"])(
    "uses the development email on %s",
    (url) => {
      expect(
        accessMode(new Request(url), {
          ACCESS_DEV_EMAIL: " Friend@Example.com ",
        }),
      ).toEqual({ kind: "local", email: EMAIL });
    },
  );

  it.each([
    "https://localhost:8788/x",
    "http://dashboard.example/x",
    "http://localhost.example.com/x",
    "https://dashboard.example/x",
  ])("ignores the development email on %s", (url) => {
    expect(accessMode(new Request(url), { ACCESS_DEV_EMAIL: EMAIL })).toEqual({
      kind: "off",
    });
  });

  it("ignores the development email when Access is configured", () => {
    expect(accessMode(local, { ...both, ACCESS_DEV_EMAIL: EMAIL })).toEqual({
      kind: "access",
      ...settings,
    });
  });
});

describe("verifyAccessToken", () => {
  let signer: Awaited<ReturnType<typeof createSigner>>;
  beforeAll(async () => {
    signer = await createSigner();
  });

  const verify = (token: string | null) =>
    verifyAccessToken(tokenRequest(token), settings, signer.keysFor);

  it("returns the token's email, trimmed and lowercased", async () => {
    const token = await signToken(signer.privateKey, {
      claims: { email: " Friend@Example.COM " },
    });
    await expect(verify(token)).resolves.toEqual({
      status: "ok",
      email: EMAIL,
    });
  });

  it.each([
    ["wrong issuer", { issuer: "https://other.cloudflareaccess.com" }],
    ["wrong audience", { audience: "other" }],
    ["expired", { expires: "-5m" }],
    ["no exp", { expires: null }],
    ["unknown key id", { kid: "k2" }],
    ["no email", { claims: {} }],
    ["empty email", { claims: { email: "  " } }],
    ["non-string email", { claims: { email: [EMAIL] } }],
  ])("denies a token with %s", async (_name, options) => {
    const outcome = await verify(await signToken(signer.privateKey, options));
    expect(outcome.status).toBe("denied");
    expect(JSON.stringify(outcome)).not.toContain(EMAIL);
  });

  it("denies another algorithm", async () => {
    const secret = new TextEncoder().encode("x".repeat(32));
    const token = await signToken(secret, { alg: "HS256" });
    await expect(verify(token)).resolves.toMatchObject({ status: "denied" });
  });

  it("denies a token signed by another key", async () => {
    const { privateKey } = await generateKeyPair("RS256");
    await expect(verify(await signToken(privateKey))).resolves.toMatchObject({
      status: "denied",
    });
  });

  it("denies a request with no token, even with one in a cookie", async () => {
    const token = await signToken(signer.privateKey);
    const request = new Request("https://dashboard.example/", {
      headers: { cookie: `CF_Authorization=${token}` },
    });
    await expect(
      verifyAccessToken(request, settings, signer.keysFor),
    ).resolves.toEqual({ status: "denied", reason: "no token" });
  });

  it("reports keys it could not fetch", async () => {
    const token = await signToken(signer.privateKey);
    await expect(
      verifyAccessToken(tokenRequest(token), settings, () => () => {
        throw new Error("fetch failed");
      }),
    ).resolves.toEqual({
      status: "keys-unavailable",
      reason: "fetch failed",
    });
  });

  it("keeps one remote key set per team domain", () => {
    expect(remoteKeysFor(TEAM)).toBe(remoteKeysFor(TEAM));
    expect(remoteKeysFor(TEAM)).not.toBe(
      remoteKeysFor("https://other.cloudflareaccess.com"),
    );
  });
});
