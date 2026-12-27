import { describe, expect, it } from "vitest";

import { parseDraftKingsUsername, parseEmail } from "../userFields";

describe("parseEmail", () => {
  it.each([
    [null, null],
    ["", null],
    ["  ", null],
    [" Friend@Example.COM ", "friend@example.com"],
  ])("reads %j as %j", (input, value) => {
    expect(parseEmail(input)).toEqual({ ok: true, value });
  });

  it.each([
    undefined,
    7,
    "friend",
    "@example.com",
    "friend@",
    "friend@example",
    "a@b@example.com",
    "fri end@example.com",
    `${"a".repeat(243)}@example.com`,
  ])("refuses %j", (input) => {
    expect(parseEmail(input).ok).toBe(false);
  });

  it("accepts 254 characters", () => {
    expect(parseEmail(`${"a".repeat(242)}@example.com`).ok).toBe(true);
  });
});

describe("parseDraftKingsUsername", () => {
  it("trims and counts code points", () => {
    const name = "\u{1F3C8}".repeat(64);
    expect(parseDraftKingsUsername(` ${name} `)).toEqual({
      ok: true,
      value: name,
    });
    expect(parseDraftKingsUsername(`${name}x`)).toEqual({
      ok: false,
      message: "DraftKings username must be at most 64 characters.",
    });
  });
});
