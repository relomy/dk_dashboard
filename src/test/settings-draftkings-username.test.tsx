import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { Link, MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "../App";

let saved: string | null = null;
let loadFails = false;
let resultsBody: unknown = null;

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
        if (loadFails) {
          return json(
            { error: { code: "internal", message: "Server error" } },
            500,
          );
        }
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
      if (url.includes("/api/results")) {
        return resultsBody === null
          ? json({ error: { code: "results_not_found", message: "none" } }, 404)
          : json(resultsBody);
      }
      return json({ error: { code: "not_found", message: "Not found" } }, 404);
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  saved = null;
  loadFails = false;
  resultsBody = null;
});

function renderSettings() {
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
  return queryClient;
}

/** Waits until the results request was made and its result is in the query cache. */
async function waitForResultsApplied(queryClient: QueryClient) {
  await vi.waitFor(() =>
    expect(queryClient.getQueryState(["recent-results"])?.status).toBe(
      "success",
    ),
  );
  // React Query notifies observers on a timer, so flush one macrotask for the render.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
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

it("does not claim the login name is in use when the saved name cannot be loaded", async () => {
  loadFails = true;
  renderSettings();

  expect(
    await screen.findByText("Could not load your DraftKings username."),
  ).toBeInTheDocument();
  expect(screen.queryByText("(your login name)")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Use login name" })).toBeDisabled();
});

it("shows the no-entries message under the field when the saved name matches no entry", async () => {
  saved = "Saved_Name";
  resultsBody = {
    schema_version: 1,
    contests: [
      {
        contest_id: "c1",
        sport: "NFL",
        name: "NFL Sunday",
        start_time: "2026-10-04T17:00:00Z",
        entries: [{ name: "other", rank: 1, points: 10, payout_cents: null }],
      },
    ],
  };
  renderSettings();

  expect(
    await screen.findByText(
      'No entries found for DraftKings username "Saved_Name" in the last 30 days.',
    ),
  ).toBeInTheDocument();
});

it("shows no no-entries message once the results are applied and an entry matches", async () => {
  saved = "dk_friend";
  resultsBody = {
    schema_version: 1,
    contests: [
      {
        contest_id: "c1",
        sport: "NFL",
        name: "NFL Sunday",
        start_time: "2026-10-04T17:00:00Z",
        entries: [
          { name: "DK_FRIEND", rank: 1, points: 10, payout_cents: null },
        ],
      },
    ],
  };
  const queryClient = renderSettings();

  await screen.findByDisplayValue("dk_friend");
  await waitForResultsApplied(queryClient);
  expect(screen.queryByText(/No entries found/)).not.toBeInTheDocument();
});

it("shows no no-entries message once the results are applied and the file does not exist", async () => {
  saved = "dk_friend";
  const queryClient = renderSettings();

  await screen.findByDisplayValue("dk_friend");
  await waitForResultsApplied(queryClient);
  expect(queryClient.getQueryData(["recent-results"])).toEqual({
    results: null,
  });
  expect(screen.queryByText(/No entries found/)).not.toBeInTheDocument();
});

it("matches My contests on the username just saved, not a cached earlier one", async () => {
  resultsBody = {
    schema_version: 1,
    contests: [
      {
        contest_id: "c1",
        sport: "NFL",
        name: "NFL Sunday",
        start_time: "2026-10-04T17:00:00Z",
        entries: [{ name: "friend", rank: 1, points: 10, payout_cents: null }],
      },
    ],
  };
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
        })
      }
    >
      <MemoryRouter initialEntries={["/my-contests"]}>
        <Link to="/settings">Go to settings</Link>
        <Link to="/my-contests">Go to my contests</Link>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByText("NFL Sunday");

  fireEvent.click(screen.getByRole("link", { name: "Go to settings" }));
  fireEvent.change(await screen.findByLabelText("DraftKings username"), {
    target: { value: "nobody" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByText("Saved.");
  fireEvent.click(screen.getByRole("link", { name: "Go to my contests" }));

  expect(
    await screen.findByText(
      'No entries found for DraftKings username "nobody" in the last 30 days.',
    ),
  ).toBeInTheDocument();
});
