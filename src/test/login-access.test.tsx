import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import App from "../App";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function renderApp(path: string) {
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

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

function stubFetch(methods: () => Promise<Response>) {
  let signedIn = false;
  const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/api/auth/methods")) return methods();
    if (url.includes("/api/auth/me")) {
      return signedIn
        ? reply({
            user: {
              id: "u1",
              username: "friend",
              role: "friend",
              must_change_password: false,
            },
          })
        : reply({ error: { code: "unauthenticated" } }, 401);
    }
    if (url.includes("/api/auth/csrf")) return reply({ csrf_token: "csrf_1" });
    if (url.includes("/api/auth/login")) {
      signedIn = true;
      return reply({
        user: {
          id: "u1",
          username: "friend",
          role: "friend",
          must_change_password: false,
        },
      });
    }
    return reply({ error: { code: "not_found", message: "Not found" } }, 404);
  });
  vi.stubGlobal("fetch", fetchSpy);
}

const accessOn = async () => reply({ password: true, access: true });
const accessOff = async () => reply({ password: true, access: false });

const emailLink = () => screen.findByRole("link", { name: "Email me a code" });

function expectPasswordOnlyPage() {
  expect(
    screen.getByText("Use your dashboard username and password."),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Sign in" })).toHaveAttribute(
    "data-variant",
    "default",
  );
  expect(
    screen.queryByRole("link", { name: "Email me a code" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("or")).not.toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
}

it("offers an emailed code above the password form when access is on", async () => {
  stubFetch(accessOn);
  renderApp("/login");

  expect(await emailLink()).toHaveAttribute(
    "href",
    "/api/auth/access?next=%2F",
  );
  expect(
    screen.getByText("We email you a code. No password needed."),
  ).toBeInTheDocument();
  expect(screen.getByText("or")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Sign in" })).toHaveAttribute(
    "data-variant",
    "outline",
  );
});

it("carries the page that asked for sign-in in the link", async () => {
  stubFetch(accessOn);
  renderApp("/my-contests");

  expect(await emailLink()).toHaveAttribute(
    "href",
    "/api/auth/access?next=%2Fmy-contests",
  );
});

it("carries the page's search and hash too", async () => {
  stubFetch(accessOn);
  renderApp("/my-contests?sport=nfl#top");

  expect(await emailLink()).toHaveAttribute(
    "href",
    "/api/auth/access?next=%2Fmy-contests%3Fsport%3Dnfl%23top",
  );
});

it.each([
  ["/history?a=1", "%2Fhistory%3Fa%3D1"],
  ["//evil.com", "%2F"],
  ["/\\evil.com", "%2F"],
  ["/.//evil.com", "%2F"],
  ["https://evil.com", "%2F"],
  ["/login?access=off", "%2F"],
])(
  "after a failed sign-in, %s becomes the next try's page",
  async (next, sent) => {
    stubFetch(accessOn);
    renderApp(`/login?access=failed&next=${encodeURIComponent(next)}`);

    expect(await emailLink()).toHaveAttribute(
      "href",
      `/api/auth/access?next=${sent}`,
    );
  },
);

it("still signs in with a password when access is on", async () => {
  stubFetch(accessOn);
  renderApp("/login");
  await emailLink();

  fireEvent.change(screen.getByLabelText("Username"), {
    target: { value: "friend" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "a-good-password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

  expect(
    await screen.findByRole("button", { name: /user menu/i }),
  ).toBeInTheDocument();
});

it("shows the password page alone when access is off", async () => {
  stubFetch(accessOff);
  renderApp("/login");

  expect(await screen.findByLabelText("Username")).toBeInTheDocument();
  expectPasswordOnlyPage();
});

it.each([
  ["the request fails", () => Promise.reject(new Error("offline"))],
  ["the server errors", async () => reply({}, 500)],
  ["the reply has another shape", async () => reply({ access: "yes" })],
])("shows the password page alone when %s", async (_name, methods) => {
  stubFetch(methods);
  renderApp("/login");

  expect(await screen.findByLabelText("Username")).toBeInTheDocument();
  expectPasswordOnlyPage();
});

it("stops waiting for the sign-in methods after 3 seconds", async () => {
  vi.useFakeTimers();
  stubFetch(() => new Promise<Response>(() => {}));
  renderApp("/login");

  await act(() => vi.advanceTimersByTimeAsync(2999));
  expect(screen.getByRole("status")).toHaveTextContent("Loading session...");
  expect(screen.queryByLabelText("Username")).not.toBeInTheDocument();

  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(screen.getByLabelText("Username")).toBeInTheDocument();
  expectPasswordOnlyPage();
});

it.each([
  [
    "not_set_up",
    "That email isn't set up on this dashboard. Ask the owner to add you.",
  ],
  ["failed", "We couldn't confirm your sign-in. Please try again."],
  [
    "unavailable",
    "Sign-in by email is unavailable right now. Please try again in a few minutes.",
  ],
  ["off", "Sign-in by email isn't switched on. Use your password."],
])("explains the %s outcome", async (code, message) => {
  stubFetch(accessOn);
  renderApp(`/login?access=${code}`);

  expect(await screen.findByRole("alert")).toHaveTextContent(message);
});

it.each(["surprise", "constructor"])(
  "says nothing about the unknown code %s",
  async (code) => {
    stubFetch(accessOn);
    renderApp(`/login?access=${code}`);

    await emailLink();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  },
);
