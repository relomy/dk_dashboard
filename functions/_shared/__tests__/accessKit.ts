// Real RS256 keys and tokens shaped like Cloudflare Access's.
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type CryptoKey,
} from "jose";

import type { KeysFor } from "../access";

export const TEAM = "https://example-team.cloudflareaccess.com";
export const AUDIENCE = "aud-123";
export const EMAIL = "friend@example.com";

export async function createSigner() {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwks = createLocalJWKSet({
    keys: [{ ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" }],
  });
  const keysFor: KeysFor = () => jwks;
  return { keysFor, privateKey };
}

export async function signToken(
  key: CryptoKey | Uint8Array,
  options: {
    claims?: Record<string, unknown>;
    issuer?: string;
    audience?: string;
    expires?: string | null;
    alg?: string;
    kid?: string;
  } = {},
): Promise<string> {
  const token = new SignJWT(options.claims ?? { email: EMAIL })
    .setProtectedHeader({
      alg: options.alg ?? "RS256",
      kid: options.kid ?? "k1",
    })
    .setIssuer(options.issuer ?? TEAM)
    .setAudience(options.audience ?? AUDIENCE);
  if (options.expires !== null) {
    token.setExpirationTime(options.expires ?? "5m");
  }
  return token.sign(key);
}

export function tokenRequest(
  token: string | null,
  url = "https://dashboard.example/api/auth/access",
): Request {
  return new Request(url, {
    headers: token ? { "Cf-Access-Jwt-Assertion": token } : {},
  });
}
