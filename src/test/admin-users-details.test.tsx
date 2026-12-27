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
import App from "../App";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

const adminUser = (overrides: Record<string, unknown>) => ({
  role: "friend",
  is_active: true,
  must_change_password: false,
  last_login_at: null,
  ...overrides,
});

const FRIEND = adminUser({
  id: "u_friend",
  username: "friend_1",
  email: "friend@example.com",
  draftkings_username: "friend_dk",
});

/** Renders the page as the owner and returns the bodies it POSTs. */
function renderAdmin(onPost: (body: Record<string, unknown>) => Response) {
  const posted: Array<Record<string, unknown>> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/auth/me")) {
        return reply({
          user: {
            id: "u_owner",
            username: "owner",
            role: "owner",
            must_change_password: false,
          },
        });
      }
      if (url.includes("/api/auth/csrf")) {
        return reply({ csrf_token: "csrf_1" });
      }
      if (url.includes("/api/admin/users")) {
        if (init?.method !== "POST") {
          return reply({
            users: [FRIEND, adminUser({ id: "u_plain", username: "plain" })],
          });
        }
        const { csrf_token: _, ...body } = JSON.parse(
          String(init.body),
        ) as Record<string, unknown>;
        posted.push({ path: url, ...body });
        return onPost(body);
      }
      return reply({ error: { code: "not_found" } }, 404);
    }),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/admin/users"]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return posted;
}

const row = (name: RegExp) => screen.getByRole("row", { name });

const cellTexts = (name: RegExp) =>
  within(row(name))
    .getAllByRole("cell")
    .map((cell) => cell.textContent);

async function openEdit() {
  await screen.findByRole("table");
  fireEvent.click(
    within(row(/friend_1/)).getByRole("button", { name: "Edit" }),
  );
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

it("shows each user's email and DraftKings username", async () => {
  renderAdmin(() => reply({}, 404));
  await screen.findByRole("table");

  expect(cellTexts(/friend_1/).slice(0, 4)).toEqual([
    "friend_1friendfriend@example.comfriend_dk",
    "friend",
    "friend@example.com",
    "friend_dk",
  ]);
  expect(cellTexts(/plain/).slice(0, 4)).toEqual([
    "plainfriend",
    "friend",
    "—",
    "—",
  ]);
});

it("creates a user who signs in by emailed code", async () => {
  const posted = renderAdmin(() =>
    reply(
      {
        user: adminUser({
          id: "u_new",
          username: "newbie",
          email: "new@example.com",
          draftkings_username: null,
        }),
        temporary_password: null,
      },
      201,
    ),
  );
  await screen.findByRole("table");

  type("Username", "newbie");
  type("Email (optional)", "new@example.com");
  expect(screen.getByLabelText("Email (optional)")).toHaveAttribute(
    "type",
    "email",
  );
  expect(
    screen.getByLabelText("Temporary password (optional)"),
  ).toHaveAccessibleDescription(
    "Leave empty to generate one, or for someone who signs in by email.",
  );
  fireEvent.click(screen.getByRole("button", { name: "Create user" }));

  expect(await screen.findByRole("status")).toHaveTextContent(
    "Created newbie. They sign in with a code sent to their email.",
  );
  expect(posted).toEqual([
    {
      path: "/api/admin/users",
      username: "newbie",
      role: "friend",
      email: "new@example.com",
    },
  ]);
  expect(cellTexts(/newbie/)[2]).toBe("new@example.com");
  expect(screen.getByLabelText("Email (optional)")).toHaveValue("");
});

it("edits a user's details and closes the form", async () => {
  const posted = renderAdmin(() =>
    reply({
      user: {
        id: "u_friend",
        email: "other@example.com",
        draftkings_username: "other_dk",
      },
    }),
  );
  await openEdit();

  expect(
    screen.getByRole("heading", { name: "Edit friend_1" }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Email")).toHaveFocus();
  expect(screen.getByLabelText("Email")).toHaveValue("friend@example.com");
  expect(
    screen.getByText(
      "Replacing an email signs this person out everywhere else.",
    ),
  ).toBeInTheDocument();

  type("Email", "other@example.com");
  type("DraftKings username", "other_dk");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(
    await screen.findByText("other@example.com", { selector: "td" }),
  ).toBeInTheDocument();
  expect(cellTexts(/friend_1/)[3]).toBe("other_dk");
  expect(
    screen.queryByRole("heading", { name: "Edit friend_1" }),
  ).not.toBeInTheDocument();
  expect(posted).toEqual([
    {
      path: "/api/admin/users-update",
      user_id: "u_friend",
      email: "other@example.com",
      draftkings_username: "other_dk",
    },
  ]);
});

it("keeps the form open with the error when saving fails", async () => {
  renderAdmin(() =>
    reply(
      {
        error: {
          code: "email_in_use",
          message: "Another user already has that email.",
        },
      },
      409,
    ),
  );
  await openEdit();

  type("Email", "taken@example.com");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Another user already has that email.",
  );
  expect(screen.getByLabelText("Email")).toHaveValue("taken@example.com");
  expect(cellTexts(/friend_1/)[2]).toBe("friend@example.com");

  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(
    screen.queryByRole("heading", { name: "Edit friend_1" }),
  ).not.toBeInTheDocument();
});

it("clears a field that is emptied", async () => {
  const posted = renderAdmin(() =>
    reply({
      user: {
        id: "u_friend",
        email: "friend@example.com",
        draftkings_username: null,
      },
    }),
  );
  await openEdit();

  type("DraftKings username", "");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(
    await screen.findByRole("row", { name: /friend_1.*—/ }),
  ).toBeInTheDocument();
  expect(cellTexts(/friend_1/)[3]).toBe("—");
  // The untouched email is not sent, so a change made elsewhere survives.
  expect(posted).toEqual([
    {
      path: "/api/admin/users-update",
      user_id: "u_friend",
      draftkings_username: null,
    },
  ]);
});

it("closes without saving when nothing changed", async () => {
  const posted = renderAdmin(() => reply({}, 500));
  await openEdit();

  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(
    screen.queryByRole("heading", { name: "Edit friend_1" }),
  ).not.toBeInTheDocument();
  expect(posted).toEqual([]);
});
