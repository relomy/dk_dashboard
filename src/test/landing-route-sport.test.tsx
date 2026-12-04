import { fireEvent, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import {
  APP_READY,
  currentPath,
  load,
  renderApp,
  store,
  stubApi,
} from "./landingRouteTestKit";

it("reaches the multi-contest Sport page from All contests", async () => {
  stubApi(load());
  renderApp("/");
  await screen.findByRole("heading", { name: /live: cfb/i }, APP_READY);

  fireEvent.pointerDown(screen.getByRole("button", { name: /user menu/i }), {
    button: 0,
    ctrlKey: false,
  });
  fireEvent.click(
    within(screen.getByRole("menu")).getByRole("menuitem", {
      name: /all contests/i,
    }),
  );

  expect(
    await screen.findByRole("heading", { name: /sport: cfb/i }, APP_READY),
  ).toBeInTheDocument();
});

it("does not open a live contest from a stale snapshot", async () => {
  const snapshot = load();
  snapshot.snapshot_at = "2026-10-03T20:28:31Z";
  stubApi(snapshot);
  renderApp("/");

  expect(
    await screen.findByText(
      /live contest data is stale\. last update:/i,
      undefined,
      APP_READY,
    ),
  ).toBeInTheDocument();
  expect(currentPath()).toBe("/");
});

it("opens the last-viewed sport instead of choosing a stale live contest", async () => {
  const snapshot = load();
  snapshot.snapshot_at = "2026-10-03T20:28:31Z";
  store.set("dk_dashboard_last_sport", "golf");
  stubApi(snapshot);
  renderApp("/");

  await screen.findByRole("heading", { name: /live: golf/i }, APP_READY);
  expect(currentPath()).toBe("/live/golf");
});

it("shows the shared unsupported message on Landing instead of redirecting", async () => {
  const snapshot = load();
  (snapshot as unknown as { schema_version: number }).schema_version = 2;
  stubApi(snapshot);
  renderApp("/");

  expect(
    await screen.findByText(
      "Unsupported snapshot schema version: 2.",
      undefined,
      APP_READY,
    ),
  ).toBeInTheDocument();
  expect(currentPath()).toBe("/");
});

it("shows the shared unsupported message on a Sport page", async () => {
  const snapshot = load();
  delete (snapshot as unknown as { schema_version?: number }).schema_version;
  stubApi(snapshot);
  renderApp("/sport/mlb");

  expect(
    await screen.findByText(
      "Unsupported snapshot schema version: unknown.",
      undefined,
      APP_READY,
    ),
  ).toBeInTheDocument();
});

it("shows an unknown update time for a producer-stale live sport with an invalid timestamp", async () => {
  const snapshot = load();
  snapshot.snapshot_at = "invalid";
  for (const sport of Object.values(snapshot.sports)) {
    sport.status = "stale";
  }
  stubApi(snapshot);
  renderApp("/");

  expect(
    await screen.findByText(
      "Live contest data is stale. Last update: unknown.",
      undefined,
      APP_READY,
    ),
  ).toBeInTheDocument();
});
