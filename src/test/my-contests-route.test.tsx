import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { contest, renderAt, stubApi } from "./myContestsTestKit";

const field = Array.from({ length: 600 }, (_, index) => ({
  name: `player${index + 1}`,
  rank: index + 1,
  points: 300 - index / 10,
  payout_cents: index < 3 ? 10_000 : 0,
}));

const results = {
  schema_version: 1,
  contests: [
    contest("c-old", "GOLF", "Golf Open", "2026-10-01T11:00:00Z", [
      { name: "Friend", rank: 1, points: 480.5, payout_cents: 150_050 },
      { name: "other", rank: 2, points: 400, payout_cents: null },
    ]),
    contest("c-big", "NFL", "NFL Sunday Million", "2026-10-04T17:00:00Z", [
      ...field.slice(0, 599),
      { name: "FRIEND", rank: 600, points: 12.5, payout_cents: null },
    ]),
    contest("c-none", "MLB", "MLB Slate", "2026-10-03T23:00:00Z", [
      { name: "someone", rank: 1, points: 10, payout_cents: 500 },
    ]),
  ],
};

beforeEach(() => {
  stubApi({ results });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("lists the user's contests newest first, matching names without regard to capitals", async () => {
  renderAt("/my-contests");

  const rows = await screen.findAllByRole("row");
  expect(rows).toHaveLength(3);
  expect(rows[1]).toHaveTextContent(
    "NFLNFL Sunday MillionNFL · Oct 4, 2026Oct 4, 2026600 of 60012.50—",
  );
  expect(rows[2]).toHaveTextContent(
    "GOLFGolf OpenGOLF · Oct 1, 2026Oct 1, 20261 of 2480.50$1,500.50",
  );
  expect(screen.queryByText("MLB Slate")).not.toBeInTheDocument();
});

it("keeps rank, points and payout in view on a narrow screen by moving sport and date under the contest name", async () => {
  renderAt("/my-contests");

  const note = await screen.findByText("NFL · Oct 4, 2026");
  expect(note).toHaveClass("sm:hidden");
  expect(screen.getByRole("columnheader", { name: "Sport" })).toHaveClass(
    "hidden",
    "sm:table-cell",
  );
  expect(screen.getByRole("columnheader", { name: "Date" })).toHaveClass(
    "hidden",
    "sm:table-cell",
  );
  for (const name of ["Rank", "Points", "Payout"]) {
    expect(screen.getByRole("columnheader", { name })).not.toHaveClass(
      "hidden",
    );
  }
});

it("opens the final standings with an entry ranked below 500 highlighted", async () => {
  renderAt("/my-contests");
  fireEvent.click(
    await screen.findByRole("link", { name: "NFL Sunday Million" }),
  );

  const mine = await screen.findByText("FRIEND");
  const row = mine.closest("tr");
  expect(row).toHaveAttribute("data-mine", "true");
  expect(row).toHaveTextContent("600FRIEND12.50—");
  const rows = screen.getAllByRole("row");
  expect(rows).toHaveLength(601);
  expect(within(rows[1]!).getByText("player1")).toBeInTheDocument();
  expect(rows[1]).not.toHaveAttribute("data-mine");
  expect(
    screen.getByRole("button", { name: "Jump to my entry" }),
  ).toBeInTheDocument();
});

it("shows the whole field in rank order on the final standings", async () => {
  renderAt("/my-contests/c-old");

  expect(
    await screen.findByRole("heading", { name: "Golf Open" }),
  ).toBeInTheDocument();
  const rows = screen.getAllByRole("row");
  expect(rows[1]).toHaveTextContent("1Friend480.50$1,500.50");
  expect(rows[2]).toHaveTextContent("2other400.00—");
});

it("says which DraftKings username was used when no entry matches, with a link to Settings", async () => {
  vi.unstubAllGlobals();
  stubApi({ results, saved: "NobodyHere" });
  renderAt("/my-contests");

  expect(
    await screen.findByText(
      /No entries found for DraftKings username "NobodyHere" in the last 30 days\./,
    ),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Change it in Settings" }),
  ).toHaveAttribute("href", "/settings");
});

it("says no results have been published when the file does not exist", async () => {
  vi.unstubAllGlobals();
  stubApi({ results: null });
  renderAt("/my-contests");

  expect(
    await screen.findByText("No results have been published yet."),
  ).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("says results are kept for 30 days when the contest is not in the file", async () => {
  renderAt("/my-contests/nope");

  expect(
    await screen.findByText(/Results are kept for 30 days\./),
  ).toBeInTheDocument();
});

it("shows a dash for a null payout, never $0", async () => {
  renderAt("/my-contests/c-big");

  await screen.findByText("FRIEND");
  expect(screen.getByText("FRIEND").closest("tr")).not.toHaveTextContent("$0");
  expect(screen.getByText("FRIEND").closest("tr")).toHaveTextContent("—");
});

it("shows $0 for an entry the producer says won nothing", async () => {
  renderAt("/my-contests/c-big");

  expect((await screen.findByText("player4")).closest("tr")).toHaveTextContent(
    "4player4299.70$0",
  );
});

it("says results could not be loaded when the file has an unknown format, not that nothing matched", async () => {
  vi.unstubAllGlobals();
  stubApi({ results: { ...results, schema_version: 2 } });
  renderAt("/my-contests");

  expect(
    await screen.findByText(/Could not load your contests\./),
  ).toBeInTheDocument();
  expect(screen.queryByText(/No entries found/)).not.toBeInTheDocument();
});

it("lists My contests in the user menu", async () => {
  renderAt("/my-contests");
  await screen.findAllByRole("row");
  fireEvent.pointerDown(screen.getByRole("button", { name: "User menu" }), {
    button: 0,
    ctrlKey: false,
  });
  expect(
    await screen.findByRole("menuitem", { name: "My contests" }),
  ).toHaveAttribute("href", "/my-contests");
});
