/**
 * How the live page words a contest's day and the time until it starts, in the reader's time zone.
 * An upcoming contest can be days away and a final days old, so nothing assumes today or last night.
 */

const DAY_MS = 86_400_000;
const WEEK_DAYS = 7;

/** Calendar days from `now` to `at`: 0 is today, 1 tomorrow, -1 yesterday. */
function daysFrom(at: Date, now: number): number {
  const midnight = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  // Rounded, as a day that changes the clocks is not 24 hours.
  return Math.round((midnight(at) - midnight(new Date(now))) / DAY_MS);
}

const clock = (at: Date) =>
  at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** "Wed Dec 30" */
const date = (at: Date) =>
  at
    .toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    })
    .replace(",", "");

const weekday = (at: Date) =>
  at.toLocaleDateString("en-US", { weekday: "long" });

const shortDate = (at: Date) =>
  at.toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** The upcoming tab's name: "Today", "Tomorrow", "Sunday" or "Jan 12". */
export function upcomingDay(startTime: string, now: number): string {
  const start = new Date(startTime);
  const days = daysFrom(start, now);
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  return days < WEEK_DAYS ? weekday(start) : shortDate(start);
}

/** The finished tab's name: "Last night", "Earlier today", "Sunday" or "Dec 12". */
export function finalDay(startTime: string | null, now: number): string {
  const start = new Date(startTime ?? "");
  if (Number.isNaN(start.getTime())) return "Last contest";
  const days = daysFrom(start, now);
  if (days >= 0) return "Earlier today";
  if (days === -1) return "Last night";
  return days > -WEEK_DAYS ? weekday(start) : shortDate(start);
}

/** A final's day in full: "Last night, Wed Dec 30", or only the date further back. Null without a time. */
export function finalDayInFull(
  time: string | null,
  now: number,
): string | null {
  const at = new Date(time ?? "");
  if (Number.isNaN(at.getTime())) return null;
  const days = daysFrom(at, now);
  if (days >= 0) return `Earlier today, ${date(at)}`;
  return days === -1 ? `Last night, ${date(at)}` : date(at);
}

/** "3:00 PM" today, else "Sun Jan 3, 3:00 PM". */
export function timeOfDay(time: string, now: number): string {
  const at = new Date(time);
  return daysFrom(at, now) === 0 ? clock(at) : `${date(at)}, ${clock(at)}`;
}

/** "today 3:00 PM", "tomorrow 3:00 PM" or "Sun Jan 3, 3:00 PM". */
export function startPhrase(startTime: string, now: number): string {
  const start = new Date(startTime);
  const days = daysFrom(start, now);
  if (days === 0) return `today ${clock(start)}`;
  if (days === 1) return `tomorrow ${clock(start)}`;
  return `${date(start)}, ${clock(start)}`;
}

/** "35m", "2h 5m" or "3d 4h" until the start; null once it has passed. */
export function timeUntil(startTime: string, now: number): string | null {
  const left = Date.parse(startTime) - now;
  if (!(left > 0)) return null;
  const minutes = Math.ceil(left / 60_000);
  const [days, hours, rest] = [
    Math.floor(minutes / 1440),
    Math.floor(minutes / 60) % 24,
    minutes % 60,
  ];
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return rest > 0 ? `${hours}h ${rest}m` : `${hours}h`;
  return `${rest}m`;
}
