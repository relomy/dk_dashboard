import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import besideFinal from "../../contract/goldens/upcoming_beside_final.json";
import upcomingOnly from "../../contract/goldens/upcoming_only.json";
import App from "../App";
import type { UpcomingContest } from "../lib/liveDay";
import type { Snapshot } from "../lib/types";
import { json } from "./myContestsTestKit";
import { SLATES } from "./nflSlateKit";

// The producer's goldens: an NBA contest (300700) starting at 23:00Z, alone and beside a final (300500).
const START = Date.parse("2026-10-04T23:00:00Z");
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function golden(source: unknown = upcomingOnly) {
  return structuredClone(source) as Snapshot;
}

function entryOf(snapshot: Snapshot, sport = "nba"): UpcomingContest {
  const entry = snapshot.upcoming_contests?.[sport];
  if (!entry) throw new Error(`No upcoming ${sport} contest`);
  return entry;
}

/** The golden with its NBA entry changed. */
function withEntry(change: Partial<UpcomingContest>) {
  const snapshot = golden();
  Object.assign(entryOf(snapshot), change);
  return snapshot;
}

let served: Snapshot;

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/auth/me")) {
        return json({
          user: {
            id: "u1",
            username: "friend",
            role: "friend",
            must_change_password: false,
          },
        });
      }
      if (url.includes("/api/account/draftkings-username")) {
        return json({
          draftkings_username: null,
          login_username: "friend",
          effective_username: "friend",
        });
      }
      if (url.includes("/api/latest")) {
        return json({ latest_snapshot_path: "snapshots/now.json" });
      }
      if (url.includes("/api/snapshot")) return json(served);
      return json({ error: { code: "not_found", message: "Not found" } }, 404);
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function Address() {
  const { pathname, search } = useLocation();
  return <output data-testid="address">{pathname + search}</output>;
}

/** Opens the page with the clock `before` the golden's start, the feed published just then. */
async function open(
  snapshot: Snapshot,
  {
    before = 5 * HOUR + 16 * MINUTE,
    age = 0,
    path = "/contests",
  }: { before?: number; age?: number; path?: string } = {},
) {
  const now = START - before;
  vi.useFakeTimers({ shouldAdvanceTime: true, now });
  served = { ...snapshot, snapshot_at: new Date(now - age).toISOString() };
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[path]}>
        <App />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { level: 1, name: "Contests" });
  await screen.findByRole("combobox", { name: "Sport" });
}

const headings = () =>
  screen.queryAllByRole("heading", { level: 2 }).map((h) => h.textContent);
const row = (name: string) =>
  screen.getByRole("link", { name: (label) => label.startsWith(name) });
const clockTime = (at: number) =>
  new Date(at).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

describe("upcoming contests on the Contests page", () => {
  it("shows the VIPs, the start time and the countdown, and opens the contest", async () => {
    await open(golden());

    expect(headings()).toEqual(["Upcoming"]);
    const upcoming = row("NBA $25 Double Up");
    expect(upcoming).toHaveTextContent("NBA · 2 VIPs");
    expect(upcoming).toHaveTextContent(`${clockTime(START)}in 5h 16m`);
    expect(upcoming).not.toHaveTextContent("Stale");
    expect(upcoming).toHaveAttribute("href", "/live/nba?contest=300700");
  });

  it("names the Early and Afternoon slates in their rows and the sport list", async () => {
    const snapshot = golden();
    const entry = entryOf(snapshot);
    snapshot.upcoming_contests = Object.fromEntries(
      SLATES.map(([key, name], index) => [
        key,
        {
          ...entry,
          contest_id: `30080${index}`,
          contest_key: `${key}:30080${index}`,
          draftkings_sport: "NFL",
          name: `${name} Double Up`,
        },
      ]),
    );
    await open(snapshot);

    for (const [, name] of SLATES) {
      expect(row(`${name} Double Up`)).toHaveTextContent(`${name} · 2 VIPs`);
      expect(screen.getByRole("option", { name })).toBeInTheDocument();
    }
  });

  it("names the day of a later start", async () => {
    await open(golden(), { before: 3 * 24 * HOUR });

    expect(row("NBA $25")).toHaveTextContent(
      new Date(START).toLocaleDateString("en-US", { weekday: "long" }),
    );
    expect(row("NBA $25")).not.toHaveTextContent("in 3d");
  });

  it.each([
    ["an incomplete list", ["a", "b"], "NBA · 2+ VIPs"],
    ["one name of an incomplete list", ["a"], "NBA · 1+ VIPs"],
  ])("counts %s as a minimum", async (_, vips, line) => {
    await open(withEntry({ vips, vips_complete: false }));

    expect(row("NBA $25")).toHaveTextContent(line);
  });

  it("says nobody is in yet only after a complete check", async () => {
    await open(withEntry({ vips: [] }));

    expect(row("NBA $25")).toHaveTextContent("NBA · No VIPs yet");
  });

  it.each([
    ["an incomplete list with no names", { vips: [], vips_complete: false }],
    ["VIPs never checked", { vips: [], vips_checked_at: undefined }],
  ])("shows only the sport for %s", async (_, change) => {
    await open(withEntry(change));

    expect(row("NBA $25")).not.toHaveTextContent("VIP");
    expect(row("NBA $25")).toHaveTextContent(/Double UpNBA\d/);
  });

  it("waits for first scores once the start has passed", async () => {
    await open(golden(), { before: -10 * MINUTE });

    expect(headings()).toEqual(["Upcoming"]);
    expect(row("NBA $25")).toHaveTextContent("Waiting for first scores");
    expect(row("NBA $25")).toHaveTextContent(`${clockTime(START)}started`);
  });

  it("flags a stalled feed and keeps the countdown", async () => {
    await open(golden(), { age: HOUR });

    expect(row("NBA $25")).toHaveTextContent("Stale data");
    expect(row("NBA $25")).toHaveTextContent("in 5h 16m");
  });

  it("flags a stalled feed beside the wait for scores", async () => {
    await open(golden(), { before: -10 * MINUTE, age: HOUR });

    expect(row("NBA $25")).toHaveTextContent(
      "Waiting for first scores · Stale data",
    );
  });

  it("lists soonest first, and offers a sport that has only an upcoming contest", async () => {
    const snapshot = golden();
    snapshot.upcoming_contests!.nfl = {
      ...entryOf(snapshot),
      contest_id: "300800",
      name: "NFL $10 Double Up",
      start_time: new Date(START - HOUR).toISOString(),
    };
    await open(snapshot);

    expect(
      screen
        .getAllByRole("link", { name: /Double Up/ })
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/live/nfl?contest=300800", "/live/nba?contest=300700"]);

    fireEvent.change(screen.getByRole("combobox", { name: "Sport" }), {
      target: { value: "nba" },
    });
    expect(
      screen.queryByRole("link", { name: /NFL \$10/ }),
    ).not.toBeInTheDocument();
    expect(row("NBA $25")).toBeInTheDocument();
  });

  it("drops a contest that never got scores", async () => {
    await open(golden(), { before: -4 * HOUR });

    expect(headings()).toEqual([]);
    expect(screen.getByText("No contests yet.")).toBeInTheDocument();
  });

  it("shows both of a sport's contests, and each row opens its own", async () => {
    const snapshot = golden(besideFinal);
    const final = snapshot.sports.nba!.contests[0]!;
    final.start_time = new Date(START - 24 * HOUR).toISOString();
    // Within the hour before the start, where a link without an id opens the upcoming contest.
    await open(snapshot, { before: 30 * MINUTE });

    expect(headings()).toEqual(["Upcoming", "Yesterday"]);
    expect(row("NBA $25 Double Up")).toHaveAttribute(
      "href",
      "/live/nba?contest=300700",
    );
    // The golden's final had no VIPs, so it is folded away.
    fireEvent.click(screen.getByRole("button", { name: /without VIPs/ }));
    fireEvent.click(row(final.name));

    expect(screen.getByTestId("address")).toHaveTextContent(
      "/live/nba?contest=300500",
    );
    expect(
      await screen.findByRole("group", { name: "Contest state" }),
    ).toHaveTextContent("Final");
  });
});

/** A contest that has not started can also arrive as a sport's primary contest. */
function notStarted() {
  const snapshot = golden(besideFinal);
  delete snapshot.upcoming_contests;
  const contest = snapshot.sports.nba!.contests[0]!;
  contest.state = "upcoming";
  contest.start_time = new Date(START).toISOString();
  contest.vip_lineups = ["friend", "other"].map((name) => ({
    entry_key: name,
    vip_entry_key: name,
    display_name: name,
  }));
  return snapshot;
}

describe("a not-yet-started primary contest", () => {
  it("has the same row, with the VIP count and one start time", async () => {
    await open(notStarted());

    const upcoming = row("NBA $5 Double Up");
    expect(upcoming).toHaveTextContent("NBA · 2 VIPs");
    expect(upcoming).toHaveTextContent(`${clockTime(START)}in 5h 16m`);
    expect(upcoming).not.toHaveTextContent("Starts");
    expect(upcoming).toHaveAttribute("href", "/live/nba?contest=300500");
  });

  it("keeps the sport's own warning", async () => {
    const snapshot = notStarted();
    snapshot.sports.nba!.status = "stale";
    await open(snapshot);

    expect(row("NBA $5 Double Up")).toHaveTextContent("Stale data");
  });

  it("is flagged by an old feed even when the sport is not", async () => {
    await open(notStarted(), { age: HOUR });

    expect(row("NBA $5 Double Up")).toHaveTextContent("Stale data");
  });

  it.each(["", "TBD"])(
    'says the start is unknown when the feed gives "%s"',
    async (startTime) => {
      const snapshot = notStarted();
      snapshot.sports.nba!.contests[0]!.start_time = startTime;
      await open(snapshot);

      expect(row("NBA $5 Double Up")).toHaveTextContent(
        /2 VIPsStart time unknown$/,
      );
    },
  );

  it("is not one of the user's contests before it starts", async () => {
    // One of its VIP entries is the signed-in user's.
    await open(notStarted(), { path: "/contests?mine=1" });

    expect(row("NBA $5 Double Up")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Mine" }),
    ).not.toBeInTheDocument();
  });
});
