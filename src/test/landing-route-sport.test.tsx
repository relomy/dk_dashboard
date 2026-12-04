import { fireEvent, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import {
  APP_READY,
  currentPath,
  load,
  renderApp,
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
