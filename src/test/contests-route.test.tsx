import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import producerSnapshot from "../../public/mock/snapshots/live-2026-10-04T18-41-34Z.json";
import App from "../App";
import { contest, json } from "./myContestsTestKit";

const NOW = new Date(2026, 11, 27, 12);
const at = (daysAgo: number) =>
  new Date(2026, 11, 27 - daysAgo, 10).toISOString();

function replay(
  id: string,
  sport: string,
  name: string,
  daysAgo: number,
  margins: (number | null)[],
) {
  return {
    contest_id: id,
    sport,
    contest_name: name,
    start_time: at(daysAgo),
    completed_at: at(daysAgo),
    ends_final: true,
    paid_places: 10,
    entry_count: 100,
    expires_at: "2027-12-20T00:00:00Z",
    vips: margins.map((margin, index) => ({
      entry_key: `${id}-${index}`,
      name: `vip_${index}`,
      margin,
      rank: index + 1,
    })),
  };
}

const replays = {
  schema_version: 1,
  replays: [
    replay("101", "nfl", "Sunday Million", 1, [12.5, -3]),
    replay("102", "nba", "Nobody Special", 1, []),
    replay("103", "nba", "Old Slate", 20, [-1.25]),
  ],
};

const results = {
  schema_version: 1,
  contests: [
    contest("101", "NFL", "Sunday Million", at(1), []),
    contest("104", "NFLSHOWDOWN", "Results Only", at(2), []),
  ],
};

const emptySnapshot = {
  schema_version: 3,
  snapshot_at: NOW.toISOString(),
  generated_at: NOW.toISOString(),
  sports: {},
};

let served: {
  snapshot: unknown;
  replays: () => Response;
  results: () => Response;
};
const missing = () =>
  json({ error: { code: "not_found", message: "Not found" } }, 404);

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
  served = {
    snapshot: emptySnapshot,
    replays: () => json(replays),
    results: () => json(results),
  };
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
      if (url.includes("/api/snapshot")) return json(served.snapshot);
      if (url.includes("/api/replays")) return served.replays();
      if (url.includes("/api/results")) return served.results();
      return missing();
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

const address = () => screen.getByTestId("address").textContent;

function open(path = "/contests") {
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
}

const headings = () =>
  screen.queryAllByRole("heading", { level: 2 }).map((h) => h.textContent);
const row = (name: string) =>
  screen.getByRole("link", { name: new RegExp(name) });

describe("the Contests page", () => {
  it("lists finished contests of every sport by day, each once", async () => {
    open();

    await screen.findByText("Sunday Million");
    expect(headings()).toEqual(["Yesterday", "Friday, Dec 25"]);
    expect(screen.getAllByText("Sunday Million")).toHaveLength(1);
    expect(row("Sunday Million")).toHaveTextContent("NFL · 1 of 2 cashed");
    expect(row("Sunday Million")).toHaveTextContent("best +12.50");
    expect(row("Sunday Million")).toHaveAttribute(
      "href",
      "/my-contests/101/replay",
    );
    expect(row("Results Only")).toHaveAttribute("href", "/my-contests/104");
    expect(row("Results Only")).not.toHaveTextContent(/VIP|cashed/);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("folds a day's contests without VIPs behind a button", async () => {
    open();

    await screen.findByText("Sunday Million");
    expect(screen.queryByText("Nobody Special")).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Show 1 without VIPs" }),
    );
    expect(screen.getByText("Nobody Special")).toBeInTheDocument();
  });

  it("shows the last week until older contests are asked for", async () => {
    open();

    await screen.findByText("Sunday Million");
    expect(screen.queryByText("Old Slate")).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Show older contests" }),
    );
    expect(screen.getByText("Old Slate")).toBeInTheDocument();
    expect(address()).toBe("/contests?weeks=3");
    expect(
      screen.queryByRole("button", { name: "Show older contests" }),
    ).not.toBeInTheDocument();
  });

  it("keeps the sport filter in the address, and hands it to the replay", async () => {
    open();

    await screen.findByText("Sunday Million");
    fireEvent.change(screen.getByRole("combobox", { name: "Sport" }), {
      target: { value: "nfl" },
    });
    expect(address()).toBe("/contests?sport=nfl");
    expect(screen.queryByText("Results Only")).not.toBeInTheDocument();
    expect(row("Sunday Million")).toHaveAttribute(
      "href",
      "/my-contests/101/replay?sport=nfl",
    );
  });

  it("says when a sport has no contests", async () => {
    open("/contests?sport=mlb");

    expect(await screen.findByText("No MLB contests yet.")).toBeInTheDocument();
  });

  it("shows the other sources when there is no replay list", async () => {
    served.replays = missing;
    open();

    await screen.findByText("Results Only");
    expect(row("Sunday Million")).toHaveAttribute("href", "/my-contests/101");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says part of the list is missing when the replay list fails, and tries again", async () => {
    served.replays = () => json({ error: {} }, 500);
    open();

    await screen.findByText("Results Only");
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(
      "Part of the list could not be loaded: replays.",
    );
    served.replays = () => json(replays);
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/1 of 2 cashed/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("puts a running contest first and opens it in Live", async () => {
    served.snapshot = {
      ...producerSnapshot,
      snapshot_at: NOW.toISOString(),
    };
    open("/contests?sport=nfl");

    await screen.findByRole("heading", { name: "Running now" });
    expect(headings()[0]).toBe("Running now");
    const name = producerSnapshot.sports.nfl.contests[0]!.name;
    expect(screen.getByText(name).closest("a")).toHaveAttribute(
      "href",
      "/live/nfl?contest=196169749",
    );
  });

  it.each([
    ["/sport/nfl", "/contests?sport=nfl"],
    ["/my-contests", "/contests?mine=1"],
  ])("opens from the old address %s", async (from, to) => {
    open(from);

    await screen.findByRole("heading", { name: "Contests" });
    expect(address()).toBe(to);
  });
});
