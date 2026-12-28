import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { memoryStorage } from "../lib/__tests__/shiftsTestKit";
import { load } from "./liveHarness";
import { liveReplay } from "./replayLiveKit";

// The whole app: Shifts, its link, and the replay's "you last looked" mark.

const SNAPSHOT_AT = "2026-10-04T18:41:34Z";
/** When Shifts was looked at before the visit under test. */
const EARLIER = "2026-10-04T17:30:00Z";

const snapshot = load() as {
  sports: {
    nfl: {
      contests: { contest_id: string; name: string; start_time: string }[];
    };
  };
};
const contest = snapshot.sports.nfl.contests[0]!;
const REPLAY_PATH = `/my-contests/${contest.contest_id}/replay`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

function reply(url: string) {
  if (url.includes("/api/auth/me"))
    return json({
      user: {
        id: "u1",
        username: "dana",
        role: "friend",
        must_change_password: false,
      },
    });
  if (url.includes("/api/latest"))
    return json({
      latest_snapshot_path: "snapshots/live.json",
      snapshot_at: SNAPSHOT_AT,
      generated_at: SNAPSHOT_AT,
      available_sports: ["nfl"],
      manifest_today_path: "manifest/2026-10-04.json",
    });
  if (url.includes("/api/snapshot")) return json(load());
  if (url.includes("/api/replay"))
    return json({
      ...liveReplay(),
      contest_id: contest.contest_id,
      contest_name: contest.name,
      start_time: contest.start_time,
    });
  return json({ error: { code: "not_found", message: "Not found" } }, 404);
}

/** The app at `path`, over storage whose Seen mark for the contest is `EARLIER`. */
function open(path: string) {
  const storage = memoryStorage();
  const seen = {
    at: Date.parse(EARLIER),
    snapshotAt: EARLIER,
    contestKey: `${contest.name}|${contest.start_time}`,
    contestState: "live",
    cashLine: { points: 0, rank: 1 },
    vips: [],
  };
  storage.setItem(
    "dk_dashboard_shifts_nfl",
    JSON.stringify({ contestKey: seen.contestKey, seen, last: seen, log: [] }),
  );
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => reply(String(input))),
  );
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** In local time, as the replay writes it. */
const time = (at: string) =>
  new Date(at).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
const marked = async () =>
  (await screen.findByText(/^You last looked at/)).textContent;

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

describe("the replay's last-looked mark", () => {
  it("shows where you were before this visit when opened from Shifts, through a VIP switch", async () => {
    open("/shifts/nfl");
    await screen.findByRole("list", { name: "VIPs" });
    fireEvent.click(
      await screen.findByRole("link", { name: "Contest so far" }),
    );
    expect(await marked()).toContain(time(EARLIER));

    const other = screen
      .getAllByRole("link")
      .find(
        (link) =>
          link.getAttribute("href")?.startsWith(`${REPLAY_PATH}?vip=`) &&
          !link.hasAttribute("aria-current"),
      )!;
    fireEvent.click(other);
    expect(await marked()).toContain(time(EARLIER));
  });

  it("reads the stored mark when the replay is opened directly", async () => {
    open(REPLAY_PATH);
    expect(await marked()).toContain(time(EARLIER));
  });
});
