import { describe, expect, it, vi } from "vitest";

// `validateCsrfDoubleSubmit` has no seam for its default cookie name, so the module is replaced.
vi.mock("../sessionCookies", () => ({ CSRF_COOKIE: "renamed_csrf" }));

const { validateCsrfDoubleSubmit } = await import("../csrf");

describe("validateCsrfDoubleSubmit default cookie name", () => {
  it("follows CSRF_COOKIE from the session-cookie module", () => {
    const request = new Request("https://dashboard.example/api/auth/login", {
      method: "POST",
      headers: { Cookie: "renamed_csrf=abc123", "X-CSRF-Token": "abc123" },
    });

    expect(validateCsrfDoubleSubmit(request)).toEqual({
      ok: true,
      token: "abc123",
    });
  });
});
