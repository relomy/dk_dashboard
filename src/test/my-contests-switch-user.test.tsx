import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import App from "../App";
import { contest, field, json } from "./myContestsTestKit";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("shows only the second user's contests after signing out and in on the same query client", async () => {
  let current: string | null = "alice";
  const results = {
    schema_version: 1,
    contests: [
      contest("c-a", "NFL", "Alice Slate", "2026-12-20T17:00:00Z", [
        ...field(10, 5, 2, 1000).filter((row) => row.name !== "Friend"),
        { name: "alice", rank: 2, points: 98, payout_cents: 1000 },
      ]),
      contest("c-b", "MLB", "Bob Slate", "2026-12-20T12:00:00Z", [
        ...field(10, 5, 3, 1000).filter((row) => row.name !== "Friend"),
        { name: "bob", rank: 3, points: 97, payout_cents: 1000 },
      ]),
    ],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/auth/me")) {
        return current === null
          ? json({ error: { code: "unauthorized", message: "no" } }, 401)
          : json({
              user: {
                id: current,
                username: current,
                role: "friend",
                must_change_password: false,
              },
            });
      }
      if (url.includes("/api/auth/csrf")) {
        return json({ csrf_token: "csrf_1" });
      }
      if (url.includes("/api/auth/logout")) {
        current = null;
        return json({ ok: true });
      }
      if (url.includes("/api/auth/login")) {
        current = (JSON.parse(String(init?.body)) as { username: string })
          .username;
        return json({
          user: {
            id: current,
            username: current,
            role: "friend",
            must_change_password: false,
          },
        });
      }
      if (url.includes("/api/account/draftkings-username")) {
        return json({
          draftkings_username: null,
          login_username: current,
          effective_username: current,
        });
      }
      if (url.includes("/api/results")) {
        return json(results);
      }
      return json({ error: { code: "not_found", message: "Not found" } }, 404);
    }),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/my-contests"]}>
        <Link to="/my-contests">Go to my contests</Link>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByText("Alice Slate");

  fireEvent.pointerDown(screen.getByRole("button", { name: "User menu" }), {
    button: 0,
    ctrlKey: false,
  });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }));

  const usernameField = await screen.findByLabelText("Username");
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0);

  fireEvent.change(usernameField, {
    target: { value: "bob" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "pw" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

  fireEvent.click(
    await screen.findByRole("link", { name: "Go to my contests" }),
  );

  expect(await screen.findByText("Bob Slate")).toBeInTheDocument();
  expect(screen.queryByText("Alice Slate")).not.toBeInTheDocument();
});
