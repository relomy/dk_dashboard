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

it("empties the query cache when a session refresh finds the session gone", async () => {
  let signedIn = true;
  const results = {
    schema_version: 1,
    contests: [
      contest("c-a", "NFL", "Alice Slate", "2026-12-20T17:00:00Z", [
        ...field(10, 5, 2, 1000).filter((row) => row.name !== "Friend"),
        { name: "alice", rank: 2, points: 98, payout_cents: 1000 },
      ]),
    ],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/auth/me")) {
        return signedIn
          ? json({
              user: {
                id: "alice",
                username: "alice",
                role: "friend",
                must_change_password: false,
              },
            })
          : json({ error: { code: "unauthorized", message: "no" } }, 401);
      }
      if (url.includes("/api/auth/csrf")) {
        return json({ csrf_token: "csrf_1" });
      }
      if (url.includes("/api/auth/change-password")) {
        return json({ ok: true });
      }
      if (url.includes("/api/account/draftkings-username")) {
        return json({
          draftkings_username: null,
          login_username: "alice",
          effective_username: "alice",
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
        <Link to="/change-password">Go to change password</Link>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByText("Alice Slate");
  expect(queryClient.getQueryCache().getAll().length).toBeGreaterThan(0);

  fireEvent.click(screen.getByRole("link", { name: "Go to change password" }));
  fireEvent.change(await screen.findByLabelText("Current password"), {
    target: { value: "old-password" },
  });
  fireEvent.change(screen.getByLabelText("New password"), {
    target: { value: "a-new-long-password" },
  });
  fireEvent.change(screen.getByLabelText("Confirm new password"), {
    target: { value: "a-new-long-password" },
  });
  signedIn = false;
  fireEvent.click(screen.getByRole("button", { name: "Save password" }));

  await screen.findByLabelText("Username");
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
});
