import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { resetLoadAnimation } from "../hooks/useLoadAnimation";
import { contest, field, renderAt, stubApi, tie } from "./myContestsTestKit";
import { picture, results, search, table } from "./finishRouteKit";

beforeEach(() => {
  resetLoadAnimation();
  stubApi({ results });
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("leads with whether the user cashed, by how much, the payout and rank", async () => {
  renderAt("/my-contests/c1");

  const result = await screen.findByRole("region", { name: "Your result" });
  expect(result).toHaveTextContent("Cashed");
  expect(result).toHaveTextContent("0.00points clear of cash");
  expect(result).toHaveTextContent("T3 of 18");
  expect(result).toHaveTextContent("2 beat you5 tied with youYou beat 10");
  expect(within(result).getByText("$5")).toHaveClass("text-cashing");
  expect(
    screen.getByText("Dec 20 · NFL Showdown, top 5 of 18 paid"),
  ).toBeInTheDocument();
});

it("says a miss and how far short it was", async () => {
  stubApi({
    results: {
      schema_version: 1,
      contests: [
        contest(
          "c5",
          "NFL",
          "Missed",
          "2026-12-20T17:00:00Z",
          [
            { name: "top", rank: 1, points: 200, payout_cents: 100 },
            { name: "friend", rank: 2, points: 198.5, payout_cents: 0 },
          ],
          1,
        ),
      ],
    },
  });
  renderAt("/my-contests/c5");

  const result = await screen.findByRole("region", { name: "Your result" });
  expect(result).toHaveTextContent("Missed the cash");
  expect(result).toHaveTextContent("−1.50points short of cash");
  expect((await picture()).getAllByRole("listitem")).toHaveLength(2);
});

it("draws the user's own row in a folded tie, each row saying its side", async () => {
  renderAt("/my-contests/c1");

  const rows = (await picture()).getAllByRole("listitem");
  const mine = rows.find((row) => row.dataset.mine === "true")!;
  expect(mine).toHaveTextContent("Friend");
  expect(mine).toHaveTextContent(", cashed");
  expect(rows[rows.indexOf(mine) + 1]).toHaveTextContent("5 others");
  expect(rows.at(-1)).toHaveTextContent("5 entries");
  expect(rows.at(-1)).toHaveTextContent(", missed the cash");
});

it("leads with the best of several entries, and moves the picture to any", async () => {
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
            ...tie(2, ["friend (1/2)", "friend (2/2)", "other"], 150),
          ],
          4,
        ),
      ],
    },
  });
  renderAt("/my-contests/c4");

  const result = await screen.findByRole("region", { name: "Your result" });
  expect(result).toHaveTextContent("best entry, points clear of cash");
  expect(result).toHaveTextContent("Payout, 2 entries$10");
  expect(result).toHaveTextContent("1 tied with you");
  const mine = within(
    within(result).getByRole("list", { name: "Your entries" }),
  ).getAllByRole("button");
  expect(mine).toHaveLength(2);
  fireEvent.click(mine[1]!);
  const current = (await picture())
    .getAllByRole("listitem")
    .filter((row) => row.getAttribute("aria-current") === "true");
  expect(current).toHaveLength(1);
  expect(current[0]).toHaveTextContent("friend (2/2)");
});

it("parks the table headings below the app header, whatever its height", async () => {
  let height = 45;
  const observers: (() => void)[] = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        observers.push(callback);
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
  for (const notify of observers) notify();
  expect(shell?.style.getPropertyValue("--app-header-height")).toBe("72px");
});

it("shows payouts in green in the table, and zero or unknown ones muted", async () => {
  renderAt("/my-contests/c1");

  const row = async (name: string) =>
    within((await (await table()).findByText(name)).closest("tr")!);
  expect((await row("top")).getByText("$100")).toHaveClass("text-cashing");
  expect((await row("ninth")).getByText("$0")).toHaveClass(
    "text-muted-foreground",
  );
  expect((await row("second")).getByText("—")).toHaveClass(
    "text-muted-foreground",
  );
});

it("keeps room under the last row for the bottom bar", async () => {
  renderAt("/my-contests/c1");

  const heading = await screen.findByRole("heading", {
    name: "All 18 entries",
  });
  expect(heading.closest("section")!.parentElement).toHaveClass("pb-20");
});

it("builds the search label, the you badge and the table from the shared primitives", async () => {
  renderAt("/my-contests/c1");

  expect(await screen.findByText("Find a name")).toHaveAttribute(
    "data-slot",
    "label",
  );
  const full = screen.getByRole("table");
  const fold = within(full).getByRole("button", { name: /friend you/ });
  expect(within(fold).getByText("you")).toHaveAttribute("data-slot", "badge");
  // Sticky headings need a table that is not wrapped in the `overflow-x-auto` box.
  expect(full).toHaveAttribute("data-slot", "table");
  expect(full.closest('[data-slot="table-container"]')).toBeNull();
});

it("folds a tie of 5 or more, but not one of 4", async () => {
  renderAt("/my-contests/c1");

  const inTable = await table();
  const fold = inTable.getByRole("button", { name: "5 entries" });
  expect(fold).toHaveAttribute("aria-expanded", "false");
  expect(inTable.queryByText("r1")).not.toBeInTheDocument();
  expect(inTable.getByText("q1")).toBeInTheDocument();
  expect(inTable.getByText("q4")).toBeInTheDocument();
  fireEvent.click(fold);
  expect(fold).toHaveAttribute("aria-expanded", "true");
  expect(inTable.getByText("r5").closest("tr")).toHaveTextContent(
    "T14r580.00$0",
  );
});

it("highlights the user's tie, and opens it with the user's entries first", async () => {
  renderAt("/my-contests/c1");

  const fold = (await table()).getByRole("button", {
    name: "friend you and 5 others",
  });
  expect(fold.closest("tr")).toHaveAttribute("data-mine", "true");
  expect(fold.closest("tr")).toHaveTextContent(
    "T3friend you and 5 others150.00$5",
  );
  fireEvent.click(fold);
  const rows = screen.getAllByRole("row");
  const at = rows.indexOf(fold.closest("tr")!);
  expect(rows[at + 1]).toHaveTextContent("Friendyou150.00$5");
  expect(rows[at + 1]).toHaveAttribute("data-mine", "true");
  expect(rows[at + 2]).toHaveTextContent("T3tieA");
});

it("puts the cash line divider after the tie that crosses the last paid place", async () => {
  renderAt("/my-contests/c1");

  const fold = (await table()).getByRole("button", { name: /friend you/ });
  fireEvent.click(fold);
  const rows = screen.getAllByRole("row");
  const divider = rows.findIndex((row) => row.dataset.divider === "true");
  expect(rows[divider]).toHaveTextContent("Cash line 150.00");
  expect(rows[divider - 1]).toHaveTextContent("T3tieE");
  expect(rows[divider + 1]).toHaveTextContent("9ninth");
});

it("shows $0 for zero and a dash for a null payout, and a rank held by one entry has no T", async () => {
  renderAt("/my-contests/c1");

  const inTable = await table();
  expect(inTable.getByText("ninth").closest("tr")).toHaveTextContent(
    "9ninth100.00$0",
  );
  expect(inTable.getByText("second").closest("tr")).toHaveTextContent(
    "2second190.00—",
  );
});

it("searches entry names inside folded ties, and moves the picture to one", async () => {
  renderAt("/my-contests/c1");

  const input = await screen.findByLabelText("Find a name");
  fireEvent.change(input, { target: { value: "R3" } });
  const matches = within(
    screen.getByRole("list", { name: "Matching entries" }),
  ).getAllByRole("button");
  expect(matches).toHaveLength(1);
  expect(matches[0]).toHaveTextContent("T14r380.00 $0");

  fireEvent.keyDown(input, { key: "Enter" });
  expect(input).toHaveValue("r3");
  expect(screen.queryByRole("list", { name: "Matching entries" })).toBeNull();
  const current = (await picture())
    .getAllByRole("listitem")
    .find((row) => row.getAttribute("aria-current") === "true");
  expect(current).toHaveTextContent("r3");
});

it("keeps offering matches when a whole name is typed", async () => {
  renderAt("/my-contests/c1");

  const input = await screen.findByLabelText("Find a name");
  fireEvent.change(input, { target: { value: "top" } });
  expect(
    screen.getByRole("list", { name: "Matching entries" }),
  ).toHaveTextContent("top");
});

it("says when a search matches nothing, and Escape clears it", async () => {
  renderAt("/my-contests/c1");

  const input = await screen.findByLabelText("Find a name");
  fireEvent.change(input, { target: { value: "zzz" } });
  expect(screen.getByRole("status")).toHaveTextContent(
    'No entries match "zzz".',
  );
  fireEvent.keyDown(input, { key: "Escape" });
  expect(input).toHaveValue("");
});

it("jumps back to the user's entry from the bottom bar, clearing a search", async () => {
  renderAt("/my-contests/c1");

  const input = await screen.findByLabelText("Find a name");
  fireEvent.change(input, { target: { value: "zzz" } });
  const bar = screen.getByRole("button", { name: "Jump to my entry" });
  expect(bar.parentElement).toHaveTextContent("T3 · 150.00 · $5");
  fireEvent.click(bar);

  expect(input).toHaveValue("");
  const scrolled = vi.mocked(Element.prototype.scrollIntoView).mock.contexts;
  expect(scrolled).toEqual([
    screen.getByRole("region", { name: "The finish" }),
  ]);
});

it("pages up and down the standings", async () => {
  stubApi({
    results: {
      schema_version: 1,
      contests: [
        contest(
          "c6",
          "NFL",
          "Long",
          "2026-12-20T17:00:00Z",
          field(100, 50, 40, 1000),
          50,
        ),
      ],
    },
  });
  renderAt("/my-contests/c6");

  const ranks = async () =>
    (await picture())
      .getAllByRole("listitem")
      .map((row) => row.textContent ?? "");
  const opened = await ranks();
  expect(opened.some((text) => text.includes("Friend"))).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: /^\d+ lower$/ }));
  expect(await ranks()).not.toEqual(opened);
  fireEvent.click(screen.getByRole("button", { name: /^\d+ higher, up to/ }));
  expect(await ranks()).toEqual(opened);
});

it("centres on the cash line, with no result or bottom bar, without an entry", async () => {
  renderAt("/my-contests/c2");

  const result = await screen.findByRole("region", { name: "Contest result" });
  expect(result).toHaveTextContent(
    "Cash line200.00You had no entry in this contest.",
  );
  expect(screen.queryByRole("region", { name: "Your result" })).toBeNull();
  expect(screen.queryByRole("button", { name: "My entry" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Jump to my entry" })).toBeNull();
});

it("shows each row's payout only when payouts differ", async () => {
  renderAt("/my-contests/c1");
  expect((await picture()).getAllByText("$100")).toHaveLength(1);
  cleanup();

  stubApi({
    results: {
      schema_version: 1,
      contests: [
        contest(
          "c7",
          "NFL",
          "Double Up",
          "2026-12-20T17:00:00Z",
          field(6, 3, 2, 1000),
          3,
        ),
      ],
    },
  });
  renderAt("/my-contests/c7");
  expect((await picture()).queryByText("$10")).toBeNull();
});

it("leaves out the margin's caption for an entry with no points", async () => {
  stubApi({
    results: {
      schema_version: 1,
      contests: [
        contest(
          "c9",
          "NFL",
          "No Points",
          "2026-12-20T17:00:00Z",
          [
            { name: "top", rank: 1, points: 200, payout_cents: 100 },
            { name: "friend", rank: 2, points: null, payout_cents: 0 },
          ],
          1,
        ),
      ],
    },
  });
  renderAt("/my-contests/c9");

  const result = await screen.findByRole("region", { name: "Your result" });
  expect(result).toHaveTextContent("Missed the cash—");
  expect(result).not.toHaveTextContent(/of cash|short of/);
});

it("animates the picture once per page load, and not after it is used", async () => {
  const animating = () => document.querySelector(".finish-anim");
  renderAt("/my-contests/c1");
  await picture();
  expect(animating()).not.toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "My entry" }));
  expect(animating()).toBeNull();
  cleanup();

  renderAt("/my-contests/c1");
  await picture();
  expect(animating()).toBeNull();
});

it("draws no picture when paid places are unknown, but keeps the table and search", async () => {
  renderAt("/my-contests/c3");

  await screen.findByRole("heading", { name: "Unknown Paid" });
  expect(screen.getByRole("main")).not.toHaveTextContent(
    /paid|Cash line|cash|Missed/,
  );
  expect(
    screen.queryByRole("list", { name: "Entries around the cash line" }),
  ).toBeNull();
  const result = screen.getByRole("region", { name: "Your result" });
  expect(result).toHaveTextContent("T3 of 18150.00 points · $5");
  expect(document.querySelector("[data-divider]")).toBeNull();

  fireEvent.change(screen.getByLabelText("Find a name"), {
    target: { value: "r3" },
  });
  expect(screen.getAllByRole("row")).toHaveLength(2);
});

it("says it is loading until the results arrive", async () => {
  const answer = globalThis.fetch;
  vi.stubGlobal("fetch", (input: RequestInfo | URL) =>
    String(input).includes("/api/results")
      ? new Promise<Response>(() => {})
      : answer(input),
  );
  renderAt("/my-contests/c1");

  expect(await screen.findByText("Loading…")).toBeInTheDocument();
});

it("says when the standings could not be loaded", async () => {
  stubApi({ results: { schema_version: 99 } });
  renderAt("/my-contests/c1");

  expect(
    await screen.findByText(/Could not load the final standings/),
  ).toBeInTheDocument();
});

it("says results are kept for 30 days when the contest is not in the file", async () => {
  renderAt("/my-contests/nope");

  expect(
    await screen.findByText(/Results are kept for 30 days\./),
  ).toBeInTheDocument();
});

/** One contest of 60, the first 27 paid: a screenful and a few. */
const long = {
  schema_version: 1,
  contests: [
    contest(
      "c8",
      "NFL",
      "Sixty",
      "2026-12-20T17:00:00Z",
      field(60, 27, 40, 0),
      27,
    ),
  ],
};

it("shows every row when paged from one end to the other and back", async () => {
  // A result as tall as a real one: it covers the top rows of the picture.
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(422);
  stubApi({ results: long });
  renderAt("/my-contests/c8");
  await picture();

  const seen = new Set<string>();
  const collect = () => {
    const list = screen.getByRole("list", {
      name: "Entries around the cash line",
    });
    for (const row of within(list).getAllByRole("listitem")) {
      seen.add(/player\d+|Friend/.exec(row.textContent ?? "")![0]);
    }
  };
  const page = (name: RegExp) => {
    collect();
    for (let turn = 0; turn < 20; turn += 1) {
      const button = screen.queryByRole("button", { name });
      if (!button) return;
      fireEvent.click(button);
      collect();
    }
    throw new Error("paging never ended");
  };

  page(/higher/);
  seen.clear();
  page(/lower$/);
  expect(seen.size).toBe(60);
  seen.clear();
  page(/higher/);
  expect(seen.size).toBe(60);
});

it("jumps to the user's folded tie when there is no cash line, even from a search", async () => {
  renderAt("/my-contests/c3");

  await screen.findByRole("heading", { name: "Unknown Paid" });
  const input = search();
  fireEvent.change(input, { target: { value: "zzz" } });
  const bar = screen.getByRole("button", { name: "Jump to my entry" });
  expect(bar.parentElement).toHaveTextContent("T3 · 150.00 · $5");
  fireEvent.click(bar);

  expect(input).toHaveValue("");
  const scrolled = vi.mocked(Element.prototype.scrollIntoView).mock.contexts;
  expect(scrolled).toEqual([
    screen.getByRole("button", { name: /friend you/ }).closest("tr"),
  ]);
});
