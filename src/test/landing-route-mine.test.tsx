import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import myLineupSnapshot from "../../public/mock/snapshots/live-mock-my-lineup.json";
import type { Snapshot } from "../lib/types";
import {
  APP_READY,
  currentPath,
  load,
  NEVER_ANSWERS,
  renderApp,
  store,
  stubApi,
} from "./landingRouteTestKit";

// The producer fixture has no VIP lineups; each test adds the lineups it needs to a live primary contest.
function addLineups(
  snapshot: Snapshot,
  sport: string,
  lineups: { display_name: string; entry_key: string; rank?: number }[],
) {
  snapshot.sports[sport].contests[0].vip_lineups = lineups;
}

async function opened(path: string) {
  await screen.findByRole("heading", { name: /live:/i }, APP_READY);
  expect(currentPath()).toBe(path);
}

it("opens the VIPs view focused on the user's lineup in a live primary contest", async () => {
  const snapshot = load();
  addLineups(snapshot, "mlb", [
    { display_name: "Dana", entry_key: "dana-1", rank: 5 },
  ]);
  stubApi(snapshot, "dana");
  renderApp("/");

  await screen.findByRole("heading", { name: /live: mlb/i }, APP_READY);
  expect(currentPath()).toBe("/live/mlb");
  expect(
    await screen.findByRole("heading", { name: /dana/i }),
  ).toBeInTheDocument();
});

it("opens the mock user's lineup from the my-lineup mock snapshot", async () => {
  stubApi(load(myLineupSnapshot), "mock");
  renderApp("/");

  await screen.findByRole("heading", { name: /live: nfl/i }, APP_READY);
  expect(
    await screen.findByRole("heading", { name: /^mock$/i }),
  ).toBeInTheDocument();
});

it("opens the first live sport when no lineup matches the username", async () => {
  const snapshot = load();
  addLineups(snapshot, "mlb", [{ display_name: "Someone", entry_key: "s-1" }]);
  stubApi(snapshot, "dana");
  renderApp("/");

  await opened("/live/cfb");
});

it("prefers the last-viewed sport, then tab order, when several contests match", async () => {
  const snapshot = load();
  for (const sport of ["cfb", "golf", "mlb"])
    addLineups(snapshot, sport, [
      { display_name: "Dana", entry_key: `${sport}-1`, rank: 1 },
    ]);
  store.set("dk_dashboard_last_sport", "golf");
  stubApi(snapshot, "dana");
  renderApp("/");
  await opened("/live/golf");
});

it("takes the first matching sport in tab order when the last-viewed one has no match", async () => {
  const snapshot = load();
  for (const sport of ["golf", "mlb"])
    addLineups(snapshot, sport, [
      { display_name: "Dana", entry_key: `${sport}-1`, rank: 1 },
    ]);
  store.set("dk_dashboard_last_sport", "cfb");
  stubApi(snapshot, "dana");
  renderApp("/");
  await opened("/live/golf");
});

it("focuses the best-ranked lineup when several lineups match", async () => {
  const snapshot = load();
  addLineups(snapshot, "cfb", [
    { display_name: "Dana (2/3)", entry_key: "dana-2", rank: 40 },
    { display_name: "Dana (1/3)", entry_key: "dana-1", rank: 7 },
    { display_name: "Dana (3/3)", entry_key: "dana-3", rank: 90 },
  ]);
  stubApi(snapshot, "dana");
  renderApp("/");

  await screen.findByRole("heading", { name: /live: cfb/i }, APP_READY);
  expect(
    await screen.findByRole("heading", { name: /dana \(1\/3\)/i }),
  ).toBeInTheDocument();
});

it("ranks a lineup without its own rank by its standings rank", async () => {
  const snapshot = load();
  const contest = snapshot.sports.cfb.contests[0];
  const [first, second] = contest.standings;
  contest.vip_lineups = [
    { display_name: "Dana (2/2)", entry_key: second.entry_key },
    { display_name: "Dana (1/2)", entry_key: first.entry_key },
  ];
  stubApi(snapshot, "dana");
  renderApp("/");

  await screen.findByRole("heading", { name: /live: cfb/i }, APP_READY);
  expect(
    await screen.findByRole("heading", { name: /dana \(1\/2\)/i }),
  ).toBeInTheDocument();
});

it("opens the first live sport when the username fails to load", async () => {
  const snapshot = load();
  addLineups(snapshot, "mlb", [{ display_name: "Dana", entry_key: "dana-1" }]);
  stubApi(snapshot, null);
  renderApp("/");

  await opened("/live/cfb");
});

it("does not retry a failed username before opening the first live sport", async () => {
  const snapshot = load();
  addLineups(snapshot, "mlb", [{ display_name: "Dana", entry_key: "dana-1" }]);
  stubApi(snapshot, null);
  renderApp("/", { retry: 1 });

  await opened("/live/cfb");
  const asked = vi
    .mocked(fetch)
    .mock.calls.filter(([url]) =>
      String(url).includes("/api/account/draftkings-username"),
    );
  expect(asked).toHaveLength(1);
});

it("opens the first live sport when the username request never answers", async () => {
  const snapshot = load();
  addLineups(snapshot, "mlb", [{ display_name: "Dana", entry_key: "dana-1" }]);
  stubApi(snapshot, NEVER_ANSWERS);
  renderApp("/");

  await opened("/live/cfb");
});

it("leaves an explicit Live link alone", async () => {
  const snapshot = load();
  addLineups(snapshot, "mlb", [{ display_name: "Dana", entry_key: "dana-1" }]);
  stubApi(snapshot, "dana");
  renderApp("/live/golf");

  await opened("/live/golf");
});

it("still finds the user's lineup when an earlier live contest has no standings", async () => {
  const snapshot = load();
  addLineups(snapshot, "mlb", [{ display_name: "Dana", entry_key: "dana-1" }]);
  Reflect.deleteProperty(snapshot.sports.cfb.contests[0], "standings");
  stubApi(snapshot, "dana");
  renderApp("/");

  await opened("/live/mlb");
});

it("still finds the user's lineup when an earlier live contest has no VIP lineups list", async () => {
  const snapshot = load();
  addLineups(snapshot, "mlb", [{ display_name: "Dana", entry_key: "dana-1" }]);
  Reflect.deleteProperty(snapshot.sports.cfb.contests[0], "vip_lineups");
  stubApi(snapshot, "dana");
  renderApp("/");

  await opened("/live/mlb");
});
