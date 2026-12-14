import { describe, expect, it } from "vitest";
import {
  behindLabel,
  formatAge,
  formatAgeValue,
  formatPctShort,
  formatPointsShort,
  formatValue,
} from "../format";

const NOW = "2026-10-04T12:00:00Z";

describe("formatAge", () => {
  it.each([
    ["2026-10-04T11:59:30Z", "just now"],
    ["2026-10-04T11:59:00Z", "1m ago"],
    ["2026-10-04T11:01:00Z", "59m ago"],
    ["2026-10-04T11:00:00Z", "1h ago"],
    ["2026-10-03T12:01:00Z", "23h ago"],
    ["2026-10-03T12:00:00Z", "1d ago"],
    ["2026-10-01T12:00:00Z", "3d ago"],
    ["2026-10-04T12:05:00Z", "just now"],
  ])("reads %s as %s", (then, expected) => {
    expect(formatAge(then, NOW)).toBe(expected);
  });

  it.each([
    ["not a date", NOW],
    ["", NOW],
    [NOW, "not a date"],
  ])("returns null for unparseable input (%j, %j)", (then, now) => {
    expect(formatAge(then, now)).toBeNull();
  });
});

describe("behindLabel", () => {
  it.each([
    [15, "15m"],
    [59, "59m"],
    [60, "1h"],
    [119, "1h"],
    [120, "2h"],
    [720, "12h"],
    [1439, "23h"],
    [1440, "1d"],
    [2879, "1d"],
    [4320, "3d"],
  ])("labels %i minutes as %s", (minutes, expected) => {
    expect(behindLabel(minutes)).toBe(expected);
  });
});

describe("formatAgeValue", () => {
  it.each([
    [45, "45s"],
    [60, "1m 0s"],
    [3_599, "59m 59s"],
    [3_600, "1h 0m"],
    [11_520, "3h 12m"],
    [86_399, "23h 59m"],
    [86_400, "1d 0h"],
    [4_896_000, "56d 16h"],
    [null, "Unknown"],
  ])("formats %s seconds as %s", (seconds, expected) => {
    expect(formatAgeValue(seconds)).toBe(expected);
  });
});

describe("formatValue", () => {
  it.each([
    [4, "4.0"],
    [3, "3.0"],
    [2.9, "2.9"],
    [2.96, "3.0"],
    [5.85, "5.9"],
    [0, "0.0"],
    [-1.2, "-1.2"],
    [-0.04, "0.0"],
  ])("formats %s as %s", (value, expected) => {
    expect(formatValue(value)).toBe(expected);
  });
});

describe("Players row formatters", () => {
  it("shows points and ownership to one decimal", () => {
    expect(formatPointsShort(26.2)).toBe("26.2");
    expect(formatPointsShort(null)).toBe("—");
    expect(formatPctShort(82.23)).toBe("82.2%");
    expect(formatPctShort(5)).toBe("5.0%");
    expect(formatPctShort(null)).toBe("—");
  });
});
