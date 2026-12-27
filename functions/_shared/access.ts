// Cloudflare Access sign-in: whether it is on, and whether a request's token is genuine.
import {
  createRemoteJWKSet,
  errors,
  jwtVerify,
  type JWTVerifyGetKey,
} from "jose";

import type { EnvBindings } from "./types";

export type AccessSettings = { teamDomain: string; audience: string };

export type AccessMode =
  | { kind: "off" }
  | ({ kind: "access" } & AccessSettings)
  | { kind: "local"; email: string };

export type KeysFor = (teamDomain: string) => JWTVerifyGetKey;

/** `denied` is the request's fault; `keys-unavailable` means the token could not be judged. */
export type AccessOutcome =
  | { status: "ok"; email: string }
  | { status: "denied"; reason: string }
  | { status: "keys-unavailable"; reason: string };

const TEAM_DOMAIN = /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/;
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1"]);

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function accessMode(
  request: Request,
  env: Partial<
    Pick<EnvBindings, "ACCESS_TEAM_DOMAIN" | "ACCESS_AUD" | "ACCESS_DEV_EMAIL">
  >,
): AccessMode {
  const teamDomain = env.ACCESS_TEAM_DOMAIN?.trim() ?? "";
  const audience = env.ACCESS_AUD?.trim() ?? "";
  if (teamDomain || audience) {
    // Half-configured Access is off, never the local stand-in.
    if (!TEAM_DOMAIN.test(teamDomain)) {
      console.error("ACCESS_MISCONFIGURED setting=ACCESS_TEAM_DOMAIN");
      return { kind: "off" };
    }
    if (!audience) {
      console.error("ACCESS_MISCONFIGURED setting=ACCESS_AUD");
      return { kind: "off" };
    }
    return { kind: "access", teamDomain, audience };
  }

  // Stands in for Access during local Functions development only.
  const email = normalizeEmail(env.ACCESS_DEV_EMAIL ?? "");
  const url = new URL(request.url);
  return email && url.protocol === "http:" && LOCAL_HOSTNAMES.has(url.hostname)
    ? { kind: "local", email }
    : { kind: "off" };
}

// jose caches fetched keys inside each key set, so keep one per team domain for the isolate's lifetime.
const remoteKeys = new Map<string, JWTVerifyGetKey>();

export function remoteKeysFor(teamDomain: string): JWTVerifyGetKey {
  let keys = remoteKeys.get(teamDomain);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`${teamDomain}/cdn-cgi/access/certs`));
    remoteKeys.set(teamDomain, keys);
  }
  return keys;
}

export async function verifyAccessToken(
  request: Request,
  { teamDomain, audience }: AccessSettings,
  keysFor: KeysFor = remoteKeysFor,
): Promise<AccessOutcome> {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) {
    return { status: "denied", reason: "no token" };
  }
  // Fail closed: jose skips the issuer or audience check when its expected value is undefined.
  if (!teamDomain || !audience) {
    return { status: "denied", reason: "not configured" };
  }
  let keysUnavailable = false;
  try {
    const keys = keysFor(teamDomain);
    const lookUpKey: JWTVerifyGetKey = async (header, jws) => {
      try {
        return await keys(header, jws);
      } catch (error) {
        // Keys that hold no single match condemn the token; any other lookup failure is on the keys' side.
        keysUnavailable = !(
          error instanceof errors.JWKSNoMatchingKey ||
          error instanceof errors.JWKSMultipleMatchingKeys
        );
        throw error;
      }
    };
    const { payload } = await jwtVerify(token, lookUpKey, {
      algorithms: ["RS256"],
      issuer: teamDomain,
      audience,
      requiredClaims: ["exp"],
    });
    const email =
      typeof payload.email === "string" ? normalizeEmail(payload.email) : "";
    return email
      ? { status: "ok", email }
      : { status: "denied", reason: "no email claim" };
  } catch (error) {
    // Only the message: jose errors also carry the token's claims, which include the user's email.
    const reason = error instanceof Error ? error.message : String(error);
    return { status: keysUnavailable ? "keys-unavailable" : "denied", reason };
  }
}
