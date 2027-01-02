import { describe, expect, it } from "vitest";
import {
  behindLabel,
  formatAgeValue,
  formatAgo,
  formatPctShort,
  formatPointsShort,
  formatValue,
} from "../format";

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

describe("formatAgo", () => {
  it.each([
    [0, "just now"],
    [59, "just now"],
    [120, "2 min ago"],
    [7_199, "1 h ago"],
    [172_800, "2 d ago"],
  ])("reads %i seconds as %s", (seconds, expected) => {
    expect(formatAgo(seconds)).toBe(expected);
  });
});
