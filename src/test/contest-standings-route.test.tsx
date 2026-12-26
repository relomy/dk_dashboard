import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { contest, renderAt, stubApi, tie, type Row } from "./myContestsTestKit";

const entries: Row[] = [
  { name: "top", rank: 1, points: 200, payout_cents: 10_000 },
  { name: "second", rank: 2, points: 190, payout_cents: null },
  ...tie(3, ["tieA", "tieB", "Friend", "tieC", "tieD", "tieE"], 150),
  { name: "ninth", rank: 9, points: 100, payout_cents: 0 },
  ...tie(10, ["q1", "q2", "q3", "q4"], 90),
  ...tie(14, ["r1", "r2", "r3", "r4", "r5"], 80),
];

const results = {
  schema_version: 1,
  contests: [
    contest("c1", "NFLSHOWDOWN", "Big Tie", "2026-12-20T17:00:00Z", entries, 5),
    contest(
      "c2",
      "NFL",
      "No Entry",
      "2026-12-20T17:00:00Z",
      entries.slice(0, 2),
      1,
    ),
    contest("c3", "NFL", "Unknown Paid", "2026-12-20T17:00:00Z", entries, null),
  ],
};

beforeEach(() => {
  stubApi({ results });
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("shows the header facts and a result card for the user", async () => {
  renderAt("/my-contests/c1");

  expect(await screen.findByText(/Dec 20 · NFL Showdown/)).toHaveTextContent(
    "Dec 20 · NFL Showdown · 18 entries · 5 paid places",
  );
  const card = screen.getByRole("region", { name: "Your result" });
  expect(card).toHaveTextContent("friend you");
  expect(card).toHaveTextContent("Rank T3 of 18");
  expect(card).toHaveTextContent(
    "Tied with 5 others · 150.00 points · On the cash line",
  );
  expect(within(card).getByText("$5")).toHaveClass("text-cashing");
  expect(within(card).getByRole("img")).toBeInTheDocument();
});

it('counts only other people in "tied with" when the user holds several entries in the tie', async () => {
  stubApi({
    results: {
      schema_version: 1,
      contests: [
        contest(
          "c4",
          "NFL",
          "Two Mine",
          "2026-12-20T17:00:00Z",
          [
            { name: "top", rank: 1, points: 200, payout_cents: 100 },
            ...tie(2, ["friend", "friend (2/2)", "other"], 150),
          ],
          3,
        ),
      ],
    },
  });
  renderAt("/my-contests/c4");

  const card = await screen.findByRole("region", { name: "Your result" });
  expect(card).toHaveTextContent("Tied with 1 other · 150.00 points");
});

it("parks the table headings below the app header, whatever its height", async () => {
  let height = 45;
  let notify: () => void = () => {};
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        notify = callback;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(
    () => height,
  );
  renderAt("/my-contests/c1");

  const head = await screen.findByRole("columnheader", { name: "Rank" });
  const shell = screen.getByRole("banner").parentElement;
  expect(head.className).toContain("top-[var(--app-header-height,");
  expect(shell?.style.getPropertyValue("--app-header-height")).toBe("45px");

  height = 72;
  notify();
  expect(shell?.style.getPropertyValue("--app-header-height")).toBe("72px");
});

it("shows payouts in green in the table, and zero or unknown ones muted", async () => {
  renderAt("/my-contests/c1");

  const row = async (name: string) =>
    within((await screen.findByText(name)).closest("tr")!);
  expect((await row("top")).getByText("$100")).toHaveClass("text-cashing");
  expect((await row("ninth")).getByText("$0")).toHaveClass(
    "text-muted-foreground",
  );
  expect((await row("second")).getByText("—")).toHaveClass(
    "text-muted-foreground",
  );
});

it("keeps room under the last row for the bottom bar at every width", async () => {
  renderAt("/my-contests/c1");

  const heading = await screen.findByRole("heading", { name: "Big Tie" });
  // `sm:p-6` would reset the bottom padding from 640px up, so the page needs its own `sm:pb-24`.
  expect(heading.closest(".max-w-4xl")).toHaveClass("pb-24", "sm:pb-24");
});

it("builds the search label, the you badge and the table from the shared primitives", async () => {
  renderAt("/my-contests/c1");

  const card = await screen.findByRole("region", { name: "Your result" });
  expect(screen.getByText("Find a name")).toHaveAttribute("data-slot", "label");
  expect(within(card).getByText("you")).toHaveAttribute("data-slot", "badge");
  // Sticky headings need a table that is not wrapped in the `overflow-x-auto` box.
  const table = screen.getByRole("table");
  expect(table).toHaveAttribute("data-slot", "table");
  expect(table.closest('[data-slot="table-container"]')).toBeNull();
});

it("folds a tie of 5 or more, but not one of 4", async () => {
  renderAt("/my-contests/c1");

  const fold = await screen.findByRole("button", { name: "5 entries" });
  expect(fold).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByText("r1")).not.toBeInTheDocument();
  expect(screen.getByText("q1")).toBeInTheDocument();
  expect(screen.getByText("q4")).toBeInTheDocument();
  fireEvent.click(fold);
  expect(fold).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText("r5").closest("tr")).toHaveTextContent(
    "T14r580.00$0",
  );
});

it("highlights the user's tie, and opens it with the user's entries first", async () => {
  renderAt("/my-contests/c1");

  const fold = await screen.findByRole("button", {
    name: "friend you and 5 others",
  });
  expect(fold.closest("tr")).toHaveAttribute("data-mine", "true");
  expect(fold.closest("tr")).toHaveTextContent(
    "T3friend you and 5 others150.00$5",
  );
  fireEvent.click(fold);
  const rows = screen.getAllByRole("row");
  const at = rows.indexOf(fold.closest("tr")!);
  expect(rows[at + 1]).toHaveTextContent("T3Friend150.00$5");
  expect(rows[at + 1]).toHaveAttribute("data-mine", "true");
  expect(rows[at + 2]).toHaveTextContent("T3tieA");
});

it("puts the cash line divider after the tie that crosses the last paid place", async () => {
  renderAt("/my-contests/c1");

  const fold = await screen.findByRole("button", { name: /friend you/ });
  fireEvent.click(fold);
  const rows = screen.getAllByRole("row");
  const divider = rows.findIndex((row) => row.dataset.divider === "true");
  expect(rows[divider]).toHaveTextContent("Cash line 150.00");
  expect(rows[divider - 1]).toHaveTextContent("T3tieE");
  expect(rows[divider + 1]).toHaveTextContent("9ninth");
});

it("shows $0 for zero and a dash for a null payout, and a rank held by one entry has no T", async () => {
  renderAt("/my-contests/c1");

  expect((await screen.findByText("ninth")).closest("tr")).toHaveTextContent(
    "9ninth100.00$0",
  );
  expect(screen.getByText("second").closest("tr")).toHaveTextContent(
    "2second190.00—",
  );
});

it("searches entry names inside folded ties, ignoring capitals, with no folding or divider", async () => {
  renderAt("/my-contests/c1");

  fireEvent.change(await screen.findByLabelText("Find a name"), {
    target: { value: "R3" },
  });
  const rows = screen.getAllByRole("row");
  expect(rows).toHaveLength(2);
  expect(rows[1]).toHaveTextContent("T14r380.00$0");
  expect(screen.queryByRole("button", { name: "5 entries" })).toBeNull();
  expect(document.querySelector("[data-divider]")).toBeNull();
});

it("says when a search matches nothing", async () => {
  renderAt("/my-contests/c1");

  fireEvent.change(await screen.findByLabelText("Find a name"), {
    target: { value: "zzz" },
  });
  expect(screen.getByText('No entries match "zzz".')).toBeInTheDocument();
});

it("clears an active search and scrolls to the user's folded tie from the bottom bar", async () => {
  renderAt("/my-contests/c1");

  const input = await screen.findByLabelText("Find a name");
  fireEvent.change(input, { target: { value: "zzz" } });
  const bar = screen.getByRole("button", { name: "Jump to my entry" });
  expect(bar.parentElement).toHaveTextContent("T3 · 150.00 · $5");
  fireEvent.click(bar);

  expect(input).toHaveValue("");
  const scrolled = vi.mocked(Element.prototype.scrollIntoView).mock.contexts;
  expect(scrolled).toHaveLength(1);
  expect(scrolled[0]).toBe(
    screen.getByRole("button", { name: /friend you/ }).closest("tr"),
  );
});

it("has no result card or bottom bar when the user has no entry", async () => {
  renderAt("/my-contests/c2");

  await screen.findByRole("heading", { name: "No Entry" });
  expect(screen.queryByRole("region", { name: "Your result" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Jump to my entry" })).toBeNull();
});

it("leaves out the divider, distance and paid places when paid places are unknown", async () => {
  renderAt("/my-contests/c3");

  await screen.findByRole("heading", { name: "Unknown Paid" });
  expect(screen.getByRole("main")).not.toHaveTextContent(
    /paid places|Cash line|above cash|Missed/,
  );
  expect(document.querySelector("[data-divider]")).toBeNull();
});

it("says results are kept for 30 days when the contest is not in the file", async () => {
  renderAt("/my-contests/nope");

  expect(
    await screen.findByText(/Results are kept for 30 days\./),
  ).toBeInTheDocument();
});
