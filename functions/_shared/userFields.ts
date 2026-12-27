// The User fields an owner or the User can set. Empty string or null clears a field.

import { normalizeEmail } from "./access";

const MAX_DRAFTKINGS_USERNAME_LENGTH = 64;
const MAX_EMAIL_LENGTH = 254;
const EMAIL = /^[^\s@]+@[^\s@]*\.[^\s@]*$/;

export type ParsedField =
  | { ok: true; value: string | null }
  | { ok: false; message: string };

export function parseEmail(value: unknown): ParsedField {
  if (value !== null && typeof value !== "string") {
    return { ok: false, message: "Email must be a string or null." };
  }
  const email = normalizeEmail(value ?? "");
  if (email === "") {
    return { ok: true, value: null };
  }
  return email.length <= MAX_EMAIL_LENGTH && EMAIL.test(email)
    ? { ok: true, value: email }
    : { ok: false, message: "Enter a valid email address." };
}

export function parseDraftKingsUsername(value: unknown): ParsedField {
  if (value !== null && typeof value !== "string") {
    return {
      ok: false,
      message: "DraftKings username must be a string or null.",
    };
  }
  const trimmed = value === null ? "" : value.trim();
  if (Array.from(trimmed).length > MAX_DRAFTKINGS_USERNAME_LENGTH) {
    return {
      ok: false,
      message: `DraftKings username must be at most ${MAX_DRAFTKINGS_USERNAME_LENGTH} characters.`,
    };
  }
  return { ok: true, value: trimmed === "" ? null : trimmed };
}
