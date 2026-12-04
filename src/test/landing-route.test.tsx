import { cleanup, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import {
  APP_READY,
  currentPath,
  load,
  renderApp,
  store,
  stubApi,
} from "./landingRouteTestKit";

// The home page and /latest both land on Live. The producer fixture has cfb, golf and mlb,
// each with a live primary contest. Landing order: live primary contest, most recently completed
// primary contest, last-viewed sport, first sport.

it("opens Live for the last-viewed sport when nothing is live or completed", async () => {
  store.set("dk_dashboard_last_sport", "mlb");
  const snapshot = load();
  for (const sport of Object.values(snapshot.sports))
    sport.contests[0].state = "cancelled";
  stubApi(snapshot);
  renderApp("/");

  expect(
    await screen.findByRole("heading", { name: /live: mlb/i }, APP_READY),
  ).toBeInTheDocument();
  expect(currentPath()).toBe("/live/mlb");
});

it("opens a live primary contest over the last-viewed sport", async () => {
  store.set("dk_dashboard_last_sport", "mlb");
  const snapshot = load();
  snapshot.sports.mlb.contests[0].state = "completed";
  stubApi(snapshot);
  renderApp("/");

  expect(
    await screen.findByRole("heading", { name: /live: cfb/i }, APP_READY),
  ).toBeInTheDocument();
});

it("opens the most recently completed primary contest over a stale last-viewed sport", async () => {
  store.set("dk_dashboard_last_sport", "cfb");
  const snapshot = load();
  for (const sport of Object.values(snapshot.sports))
    sport.contests[0].state = "completed";
  snapshot.sports.golf.contests[0].start_time = "2026-10-04T01:00:00Z";
  stubApi(snapshot);
  renderApp("/");

  expect(
    await screen.findByRole("heading", { name: /live: golf/i }, APP_READY),
  ).toBeInTheDocument();
  expect(currentPath()).toBe("/live/golf");
});

it("ignores a cancelled contest when choosing the most recently completed one", async () => {
  const snapshot = load();
  for (const sport of Object.values(snapshot.sports))
    sport.contests[0].state = "completed";
  snapshot.sports.mlb.contests[0].state = "cancelled";
  snapshot.sports.cfb.contests[0].state = "cancelled";
  stubApi(snapshot);
  renderApp("/");

  expect(
    await screen.findByRole("heading", { name: /live: golf/i }, APP_READY),
  ).toBeInTheDocument();
});

it("opens the first sport with a live primary contest for a first-time visitor", async () => {
  const snapshot = load();
  snapshot.sports.cfb.contests[0].state = "completed";
  stubApi(snapshot);
  renderApp("/");

  expect(
    await screen.findByRole("heading", { name: /live: golf/i }, APP_READY),
  ).toBeInTheDocument();
  expect(currentPath()).toBe("/live/golf");
});

it("opens the first available sport when no primary contest is live or completed", async () => {
  const snapshot = load();
  for (const sport of Object.values(snapshot.sports))
    sport.contests[0].state = "cancelled";
  stubApi(snapshot);
  renderApp("/");

  expect(
    await screen.findByRole("heading", { name: /live: cfb/i }, APP_READY),
  ).toBeInTheDocument();
});

it("ignores a remembered sport the snapshot no longer has", async () => {
  store.set("dk_dashboard_last_sport", "nba");
  stubApi(load());
  renderApp("/");

  expect(
    await screen.findByRole("heading", { name: /live: cfb/i }, APP_READY),
  ).toBeInTheDocument();
});

it("lands on the first sport when browser storage is unavailable", async () => {
  vi.stubGlobal("localStorage", undefined);
  stubApi(load());
  renderApp("/");

  expect(
    await screen.findByRole("heading", { name: /live: cfb/i }, APP_READY),
  ).toBeInTheDocument();
});

it("remembers the sport last viewed on Live for the next visit", async () => {
  const snapshot = load();
  for (const sport of Object.values(snapshot.sports))
    sport.contests[0].state = "cancelled";
  stubApi(snapshot);
  renderApp("/live/golf");
  await screen.findByRole("heading", { name: /live: golf/i }, APP_READY);

  cleanup();
  renderApp("/");

  expect(
    await screen.findByRole("heading", { name: /live: golf/i }, APP_READY),
  ).toBeInTheDocument();
});

it("redirects the retired /latest URL to the landing view", async () => {
  store.set("dk_dashboard_last_sport", "cfb");
  const snapshot = load();
  for (const sport of Object.values(snapshot.sports))
    sport.contests[0].state = "completed";
  snapshot.sports.golf.contests[0].start_time = "2026-10-04T01:00:00Z";
  stubApi(snapshot);
  renderApp("/latest");

  expect(
    await screen.findByRole("heading", { name: /live: golf/i }, APP_READY),
  ).toBeInTheDocument();
  expect(currentPath()).toBe("/live/golf");
});

it("says so when the snapshot has no sports", async () => {
  const snapshot = load();
  snapshot.sports = {};
  stubApi(snapshot);
  renderApp("/");

  expect(
    await screen.findByText(/no sports available/i, undefined, APP_READY),
  ).toBeInTheDocument();
});

it("brand link returns to the landing view", async () => {
  stubApi(load());
  renderApp("/settings");

  const brand = await screen.findByRole(
    "link",
    { name: /dk\/live/i },
    APP_READY,
  );
  expect(brand).toHaveAttribute("href", "/");
});
