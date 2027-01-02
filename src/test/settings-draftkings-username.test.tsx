import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import App from "../App";
import { waitForResultsApplied } from "./myContestsTestKit";
import {
  button,
  field,
  renderSettings,
  resultsWith,
  server,
} from "./settingsUsernameTestKit";

it("shows the login name when none is saved, saves a name and clears it", async () => {
  server.results = resultsWith("DK_Friend");
  renderSettings();

  expect(
    await screen.findByText("Using your login name, friend."),
  ).toBeInTheDocument();
  expect(
    await screen.findByText("No entries found for it in the last 30 days."),
  ).toBeInTheDocument();
  expect(await field()).toHaveAttribute("placeholder", "friend");
  expect(button("Use login name instead")).not.toBeInTheDocument();

  fireEvent.change(await field(), { target: { value: "  DK_Friend " } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Saved.")).toBeInTheDocument();
  expect(await field()).toHaveValue("DK_Friend");
  expect(screen.getByRole("status")).toHaveFocus();
  expect(await field()).not.toHaveFocus();
  expect(button("Save")).not.toBeInTheDocument();
  expect(
    await screen.findByText("Found in 1 contest, last 30 days"),
  ).toBeInTheDocument();

  fireEvent.click(
    screen.getByRole("button", { name: "Use login name instead" }),
  );
  expect(
    await screen.findByText("Using your login name, friend."),
  ).toBeInTheDocument();
  expect(await field()).toHaveValue("");
  expect(screen.getByRole("status")).toHaveFocus();
});

it("offers Save only when the text differs from the saved name", async () => {
  server.saved = "Saved_Name";
  renderSettings();

  expect(await screen.findByDisplayValue("Saved_Name")).toBeInTheDocument();
  expect(button("Save")).not.toBeInTheDocument();

  fireEvent.change(await field(), { target: { value: "Saved_Nam" } });
  expect(button("Save")).toBeInTheDocument();

  fireEvent.change(await field(), { target: { value: "Saved_Name " } });
  expect(button("Save")).not.toBeInTheDocument();
});

it("says in how many contests the saved name was found", async () => {
  server.saved = "dk_friend";
  server.results = resultsWith("DK_Friend", "dk_friend (2/3)", "other");
  renderSettings();

  expect(
    await screen.findByText("Found in 2 contests, last 30 days"),
  ).toBeInTheDocument();
});

it("says when the saved name matches no entry", async () => {
  server.saved = "Saved_Name";
  server.results = resultsWith("other");
  renderSettings();

  expect(
    await screen.findByText(
      "No entries found for Saved_Name in the last 30 days. Check the spelling.",
    ),
  ).toBeInTheDocument();
});

const claim = /Found in|No entries found/;

it("makes no claim about the saved name while the results load", async () => {
  server.saved = "dk_friend";
  const fetchStub = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation((input, init) =>
    String(input).includes("/api/results")
      ? new Promise<Response>(() => {})
      : fetchStub(input, init),
  );
  renderSettings();

  await screen.findByDisplayValue("dk_friend");
  expect(screen.queryByText(claim)).not.toBeInTheDocument();
});

it("makes no claim about the saved name when the results fail", async () => {
  server.saved = "dk_friend";
  server.results = { schema_version: 99 };
  const queryClient = renderSettings();

  await screen.findByDisplayValue("dk_friend");
  await vi.waitFor(() =>
    expect(queryClient.getQueryState(["recent-results"])?.status).toBe("error"),
  );
  expect(screen.queryByText(claim)).not.toBeInTheDocument();
});

it("does not claim a name is in use when the saved name cannot be loaded", async () => {
  server.loadFails = true;
  renderSettings();

  expect(
    await screen.findByText("Could not load your DraftKings username."),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Using your login name/)).not.toBeInTheDocument();
  expect(await field()).toBeDisabled();
  expect(button("Use login name instead")).not.toBeInTheDocument();

  server.loadFails = false;
  server.saved = "dk_friend";
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByDisplayValue("dk_friend")).toBeEnabled();
  expect(button("Try again")).not.toBeInTheDocument();
});

it("makes no claim about the saved name when no results file exists", async () => {
  server.saved = "dk_friend";
  const queryClient = renderSettings();

  await screen.findByDisplayValue("dk_friend");
  await waitForResultsApplied(queryClient);
  expect(queryClient.getQueryData(["recent-results"])).toEqual({
    results: null,
  });
  expect(screen.queryByText(claim)).not.toBeInTheDocument();
});

it("matches My contests on the username just saved, not a cached earlier one", async () => {
  server.results = {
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
