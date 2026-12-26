import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { contest, field, renderAt, stubApi } from "./myContestsTestKit";

const results = {
  schema_version: 1,
  contests: [
    contest(
      "c-old",
      "GOLF",
      "Open C",
      "2026-12-19T17:00:00Z",
      [
        ...field(10, 5, 8, 0),
        { name: "twin", rank: 8, points: 92, payout_cents: 0 },
      ],
      5,
    ),
    contest(
      "c-early",
      "MLB",
      "Slate B",
      "2026-12-20T12:00:00Z",
      field(10, 5, 5, null),
      5,
    ),
    contest(
      "c-late",
      "NFLSHOWDOWN",
      "Showdown A",
      "2026-12-20T17:00:00Z",
      field(10, 5, 2, 1000),
      5,
    ),
    contest("c-none", "MLB", "Not mine", "2026-12-21T17:00:00Z", [
      { name: "someone", rank: 1, points: 10, payout_cents: 500 },
    ]),
    contest("c-unknown", "NFL", "Mystery D", null, field(10, 0, 4, 0), null),
  ],
};

beforeEach(() => {
  stubApi({ results });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function linkFor(name: string) {
  return screen.getByRole("link", { name: new RegExp(name) });
}

it("names the username and counts cashed contests only where paid places are known", async () => {
  renderAt("/my-contests");

  expect(await screen.findByText(/last 30 days/)).toHaveTextContent(
    "friend · last 30 days · cashed 2 of 3",
  );
});

it("groups contests by start day, newest first, with unknown dates last", async () => {
  renderAt("/my-contests");

  await screen.findByText("Showdown A");
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
  ).toEqual(["Sun, Dec 20", "Sat, Dec 19", "Date unknown"]);
  expect(
    within(screen.getByRole("main"))
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual([
    expect.stringContaining("Showdown A"),
    expect.stringContaining("Slate B"),
    expect.stringContaining("Open C"),
    expect.stringContaining("Mystery D"),
  ]);
  expect(screen.queryByText("Not mine")).not.toBeInTheDocument();
});

it("shows sport, rank and distance above the cash line, with a payout in green", async () => {
  renderAt("/my-contests");

  await screen.findByText("Showdown A");
  const row = linkFor("Showdown A");
  expect(row).toHaveTextContent("NFL Showdown · 2 of 10");
  expect(row).toHaveTextContent("3.00 above cash line");
  expect(within(row).getByText("$10")).toHaveClass("text-cashing");
  expect(row).toHaveAttribute("href", "/my-contests/c-late");
  expect(within(row).getByRole("img")).toHaveAccessibleName(
    "Rank 2 of 10, 5 paid places, 3.00 above cash line",
  );
  expect(within(row).getByTestId("paid-tint")).toBeInTheDocument();
});

it("says on the cash line, and shows a dash for a cashed entry with a null payout", async () => {
  renderAt("/my-contests");

  await screen.findByText("Slate B");
  const row = linkFor("Slate B");
  expect(row).toHaveTextContent("MLB · 5 of 10");
  expect(row).toHaveTextContent("On the cash line");
  expect(row).toHaveTextContent("—");
  expect(row).not.toHaveTextContent("No payout");
});

it("marks tied ranks with T, says missed by, and shows No payout for zero", async () => {
  renderAt("/my-contests");

  await screen.findByText("Open C");
  const row = linkFor("Open C");
  expect(row).toHaveTextContent("GOLF · T8 of 11");
  expect(row).toHaveTextContent("Missed by 3.00");
  expect(row).toHaveTextContent("No payout");
});

it("leaves out tint and distance when paid places are unknown", async () => {
  renderAt("/my-contests");

  await screen.findByText("Mystery D");
  const row = linkFor("Mystery D");
  expect(row).toHaveTextContent("NFL · 4 of 10");
  expect(row).not.toHaveTextContent("cash line");
  expect(row).not.toHaveTextContent("Missed");
  expect(within(row).queryByTestId("paid-tint")).not.toBeInTheDocument();
  expect(within(row).getByRole("img")).toHaveAccessibleName(
    "Rank 4 of 10, paid places unknown",
  );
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
  await screen.findByText("Showdown A");
  fireEvent.pointerDown(screen.getByRole("button", { name: "User menu" }), {
    button: 0,
    ctrlKey: false,
  });
  expect(
    await screen.findByRole("menuitem", { name: "My contests" }),
  ).toHaveAttribute("href", "/my-contests");
});
