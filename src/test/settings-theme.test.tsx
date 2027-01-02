import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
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
  return await screen.findByRole("radiogroup", { name: "Theme" });
}

const swatch = (name: string) => screen.getByRole("radio", { name });

it("offers a swatch per registered theme, in its own tokens, and defaults to Dark", async () => {
  const group = await renderSettings();

  const radios = within(group).getAllByRole("radio");
  expect(radios.map((radio) => radio.parentElement!.textContent)).toEqual(
    THEMES.map((theme) => theme.label),
  );
  expect(
    radios.map((radio) =>
      radio.nextElementSibling!.getAttribute("data-theme")!,
    ),
  ).toEqual(THEMES.map((theme) => theme.id));
  expect(swatch("Dark")).toBeChecked();
});

it("switches the theme, applies it to the page and saves it", async () => {
  await renderSettings();

  fireEvent.click(swatch("Catppuccin Mocha"));

  expect(swatch("Catppuccin Mocha")).toBeChecked();
  expect(document.documentElement.dataset.theme).toBe("mocha");
  expect(store.get(THEME_STORAGE_KEY)).toBe("mocha");

  fireEvent.click(swatch("Dark"));

  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(store.get(THEME_STORAGE_KEY)).toBe("dark");
});

it("shows the saved theme on load", async () => {
  store.set(THEME_STORAGE_KEY, "mocha");
  await renderSettings();

  expect(swatch("Catppuccin Mocha")).toBeChecked();
});

it("shows Dark when the saved theme is unknown", async () => {
  store.set(THEME_STORAGE_KEY, "latte");
  await renderSettings();

  expect(swatch("Dark")).toBeChecked();
});
