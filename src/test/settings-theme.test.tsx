import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "../App";
import { THEME_STORAGE_KEY, THEMES } from "../lib/theme";

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  // Node's own `localStorage` shadows jsdom's in this environment, so tests bring a working one.
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) =>
      String(input).includes("/api/auth/me")
        ? new Response(
            JSON.stringify({
              user: {
                id: "u1",
                username: "friend",
                role: "friend",
                must_change_password: false,
              },
            }),
            { status: 200 },
          )
        : new Response(
            JSON.stringify({
              error: { code: "not_found", message: "Not found" },
            }),
            {
              status: 404,
            },
          ),
    ),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.theme;
});

async function renderSettings() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/settings"]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return (await screen.findByLabelText("Theme")) as HTMLSelectElement;
}

it("offers every registered theme and defaults to Dark", async () => {
  const select = await renderSettings();

  expect([...select.options].map((option) => option.textContent)).toEqual(
    THEMES.map((theme) => theme.label),
  );
  expect(select).toHaveValue("dark");
});

it("switches the theme, applies it to the page and saves it", async () => {
  const select = await renderSettings();

  fireEvent.change(select, { target: { value: "mocha" } });

  expect(select).toHaveValue("mocha");
  expect(document.documentElement.dataset.theme).toBe("mocha");
  expect(store.get(THEME_STORAGE_KEY)).toBe("mocha");

  fireEvent.change(select, { target: { value: "dark" } });

  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(store.get(THEME_STORAGE_KEY)).toBe("dark");
});

it("shows the saved theme on load", async () => {
  store.set(THEME_STORAGE_KEY, "mocha");

  expect(await renderSettings()).toHaveValue("mocha");
});

it("shows Dark when the saved theme is unknown", async () => {
  store.set(THEME_STORAGE_KEY, "latte");

  expect(await renderSettings()).toHaveValue("dark");
});
