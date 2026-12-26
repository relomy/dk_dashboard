import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "../App";

let saved: string | null = null;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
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
      if (url.includes("/api/auth/csrf")) {
        return json({ csrf_token: "csrf_1" });
      }
      if (url.includes("/api/account/draftkings-username")) {
        if (init?.method === "POST") {
          const body = JSON.parse(String(init.body)) as {
            draftkings_username: string | null;
          };
          saved = body.draftkings_username?.trim() || null;
        }
        return json({
          draftkings_username: saved,
          login_username: "friend",
          effective_username: saved ?? "friend",
        });
      }
      return json({ error: { code: "not_found", message: "Not found" } }, 404);
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  saved = null;
});

function renderSettings() {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={["/settings"]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it("shows the login name when none is saved, saves a name and clears it", async () => {
  renderSettings();

  expect(await screen.findByText("(your login name)")).toBeInTheDocument();
  const input = await screen.findByLabelText("DraftKings username");
  fireEvent.change(input, { target: { value: "  DK_Friend " } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Saved.")).toBeInTheDocument();
  expect(screen.getByLabelText("DraftKings username")).toHaveValue("DK_Friend");
  expect(screen.queryByText("(your login name)")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Use login name" }));
  expect(await screen.findByText("(your login name)")).toBeInTheDocument();
  expect(screen.getByLabelText("DraftKings username")).toHaveValue("");
});

it("shows a saved name from the server", async () => {
  saved = "Saved_Name";
  renderSettings();
  expect(await screen.findByDisplayValue("Saved_Name")).toBeInTheDocument();
});
