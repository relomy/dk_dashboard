import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import snapshotFixture from "../../public/mock/snapshots/live-2026-10-03T20-48-31Z.json";
import App from "../App";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderApp(path: string) {
  vi.spyOn(Date, "now").mockReturnValue(
    Date.parse("2026-10-03T20:48:31Z") + 60_000,
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it("redirects unauthenticated users to /login", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/auth/me")) {
        return new Response(
          JSON.stringify({
            error: {
              code: "unauthenticated",
              message: "Authentication required.",
            },
          }),
          { status: 401 },
        );
      }
      return new Response(
        JSON.stringify({ error: { code: "not_found", message: "Not found" } }),
        { status: 404 },
      );
    }),
  );

  renderApp("/");
  expect(
    await screen.findByRole("heading", { name: /sign in/i }),
  ).toBeInTheDocument();
});

it("redirects authenticated users with must_change_password to /change-password", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/auth/me")) {
        return new Response(
          JSON.stringify({
            user: {
              id: "u1",
              username: "friend",
              role: "friend",
              must_change_password: true,
            },
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({ error: { code: "not_found", message: "Not found" } }),
        { status: 404 },
      );
    }),
  );

  renderApp("/");
  expect(
    await screen.findByRole("heading", { name: /change password/i }),
  ).toBeInTheDocument();
});

it("allows authenticated friend to reach dashboard routes", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/auth/me")) {
        return new Response(
          JSON.stringify({
            user: {
              id: "u1",
              username: "friend",
              role: "friend",
              must_change_password: false,
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/latest") || url.includes("/mock/latest.json")) {
        return new Response(
          JSON.stringify({
            latest_snapshot_path: "snapshots/live-2026-10-03T20-48-31Z.json",
            snapshot_at: "2026-10-03T20:48:31Z",
            generated_at: "2026-10-03T20:48:31Z",
            available_sports: ["cfb", "golf", "mlb"],
            manifest_today_path: "manifest/2026-10-03.json",
          }),
          { status: 200 },
        );
      }

      return new Response(JSON.stringify(snapshotFixture), { status: 200 });
    }),
  );

  renderApp("/");
  expect(
    await screen.findByRole("heading", { name: /live: cfb/i }),
  ).toBeInTheDocument();
});

it("clears local auth state when logout request fails", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/auth/me")) {
        return new Response(
          JSON.stringify({
            user: {
              id: "u1",
              username: "friend",
              role: "friend",
              must_change_password: false,
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/latest") || url.includes("/mock/latest.json")) {
        return new Response(
          JSON.stringify({
            latest_snapshot_path: "snapshots/live-2026-10-03T20-48-31Z.json",
            snapshot_at: "2026-10-03T20:48:31Z",
            generated_at: "2026-10-03T20:48:31Z",
            available_sports: ["cfb", "golf", "mlb"],
            manifest_today_path: "manifest/2026-10-03.json",
          }),
          { status: 200 },
        );
      }
      if (url.includes("/api/auth/csrf")) {
        return new Response(JSON.stringify({ csrf_token: "csrf_1" }), {
          status: 200,
        });
      }
      if (url.includes("/api/auth/logout")) {
        return new Response(
          JSON.stringify({
            error: {
              code: "unauthenticated",
              message: "Authentication required.",
            },
          }),
          { status: 401 },
        );
      }

      return new Response(JSON.stringify(snapshotFixture), { status: 200 });
    }),
  );

  renderApp("/");
  expect(
    await screen.findByRole("heading", { name: /live: cfb/i }),
  ).toBeInTheDocument();

  fireEvent.pointerDown(screen.getByRole("button", { name: /user menu/i }), {
    button: 0,
    ctrlKey: false,
  });
  fireEvent.click(
    within(screen.getByRole("menu")).getByRole("menuitem", {
      name: /sign out/i,
    }),
  );

  expect(
    await screen.findByRole("heading", { name: /sign in/i }),
  ).toBeInTheDocument();
});
