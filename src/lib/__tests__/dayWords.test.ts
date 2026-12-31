import { describe, expect, it } from "vitest";
import {
  finalDay,
  finalDayInFull,
  startPhrase,
  timeUntil,
  upcomingDay,
} from "../dayWords";

// Local times, as the words are the reader's. Thursday, December 31 2026, noon.
const NOW = new Date(2026, 11, 31, 12).getTime();
const local = (month: number, day: number, hour: number, minute = 0) =>
  new Date(month === 0 ? 2027 : 2026, month, day, hour, minute).toISOString();

describe("day words", () => {
  it("names the upcoming tab by how far off the start is", () => {
    expect(upcomingDay(local(11, 31, 19), NOW)).toBe("Today");
    expect(upcomingDay(local(0, 1, 19), NOW)).toBe("Tomorrow");
    expect(upcomingDay(local(0, 3, 13), NOW)).toBe("Sunday");
    expect(upcomingDay(local(0, 9, 13), NOW)).toBe("Jan 9");
  });

  const ran = (
    startTime: string | null,
    completedAt: string | null = null,
  ) => ({
    startTime,
    completedAt,
  });

  it("names a final's day", () => {
    expect(finalDay(ran(local(11, 31, 1)), NOW)).toBe("Earlier today");
    expect(finalDay(ran(local(11, 30, 19)), NOW)).toBe("Last night");
    expect(finalDay(ran(local(11, 30, 13)), NOW)).toBe("Yesterday");
    expect(finalDay(ran(local(11, 27, 13)), NOW)).toBe("Sunday");
    expect(finalDayInFull(ran(local(11, 30, 19)), NOW)?.words).toBe(
      "Last night, Wed Dec 30",
    );
    expect(finalDayInFull(ran(null), NOW)).toBeNull();
  });

  it("names a contest of several days by the day it finished", () => {
    const golf = ran(local(11, 24, 7), local(11, 27, 18));
    expect(finalDay(golf, NOW)).toBe("Sunday");
    expect(finalDayInFull(golf, NOW)?.words).toBe("Sun Dec 27");
    const overnight = ran(local(11, 30, 19), local(11, 31, 1));
    expect(finalDay(overnight, NOW)).toBe("Last night");
  });

  it("says when a start is", () => {
    expect(startPhrase(local(11, 31, 15), NOW)).toBe("today 3:00 PM");
    expect(startPhrase(local(0, 1, 19), NOW)).toBe("tomorrow 7:00 PM");
    expect(startPhrase(local(0, 3, 13), NOW)).toBe("Sun Jan 3, 1:00 PM");
  });

  it("counts down in minutes, hours and days", () => {
    expect(timeUntil(local(11, 31, 12, 35), NOW)).toBe("35m");
    expect(timeUntil(local(11, 31, 14, 5), NOW)).toBe("2h 5m");
    expect(timeUntil(local(11, 31, 15), NOW)).toBe("3h");
    expect(timeUntil(local(0, 3, 16), NOW)).toBe("3d 4h");
    expect(timeUntil(local(11, 31, 12), NOW)).toBeNull();
  });
});
