import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import ShiftsEntry from "../components/shifts/ShiftsEntry";
import { ShiftsContext } from "../context/ShiftsContext";
import type {
  CashLineShiftItem,
  ShiftItem,
  ShiftsFeed,
  VipShiftItem,
} from "../lib/shifts";

afterEach(cleanup);

function item(id: string, crossed: boolean): CashLineShiftItem | VipShiftItem {
  const shared = {
    id,
    priority: crossed ? ("high" as const) : ("normal" as const),
    detectedAt: 0,
    snapshotAt: "2026-10-04T18:00:00Z",
    parts: [],
  };
  const move = { from: 1, to: 2 };
  if (!crossed)
    return { ...shared, kind: "cash-line", points: move, rank: move };
  return {
    ...shared,
    kind: "vip",
    vipKey: id,
    rank: move,
    points: move,
    distanceToCashPoints: move,
    distanceToCashRank: move,
    crossing: { path: "in", cause: null },
  };
}

/** A feed that only answers what the entry point reads; `set` replaces the unseen items and notifies. */
function stubFeed(initial: ShiftItem[]) {
  let items = initial;
  const listeners = new Set<() => void>();
  const feed = {
    feed: () => items,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  } as unknown as ShiftsFeed;
  const set = (next: ShiftItem[]) => {
    items = next;
    listeners.forEach((listener) => listener());
  };
  return { feed, set };
}

function renderEntry(feed: ShiftsFeed | null, sport: string | null = "nfl") {
  return render(
    <MemoryRouter>
      <ShiftsContext.Provider value={feed}>
        <ShiftsEntry sport={sport} />
      </ShiftsContext.Provider>
    </MemoryRouter>,
  );
}

describe("Shifts entry point", () => {
  it("links to the sport’s Shifts page and counts unread cash crossings only", () => {
    renderEntry(
      stubFeed([item("a", true), item("b", true), item("c", false)]).feed,
    );
    const link = screen.getByRole("link", {
      name: "Shifts, 2 unread cash crossings",
    });
    expect(link.getAttribute("href")).toBe("/shifts/nfl");
    expect(screen.getByTestId("shifts-badge")).toHaveTextContent("2");
    expect(screen.getByTestId("shifts-badge").dataset.variant).toBe(
      "secondary",
    );
  });

  it("shows no badge without an unread crossing", () => {
    renderEntry(stubFeed([item("a", false)]).feed);
    expect(
      screen
        .getByRole("link", { name: "Shifts, no unread cash crossings" })
        .getAttribute("href"),
    ).toBe("/shifts/nfl");
    expect(screen.queryByTestId("shifts-badge")).toBeNull();
  });

  it("follows the count as the feed changes, without a remount", () => {
    const { feed, set } = stubFeed([]);
    renderEntry(feed);
    act(() => set([item("a", true)]));
    expect(
      screen.getByRole("link", { name: "Shifts, 1 unread cash crossing" }),
    ).toBeInTheDocument();
    act(() => set([]));
    expect(screen.queryByTestId("shifts-badge")).toBeNull();
  });

  it("renders nothing without a feed or without a sport", () => {
    const { container, unmount } = renderEntry(null);
    expect(container.textContent).toBe("");
    unmount();
    expect(
      renderEntry(stubFeed([item("a", true)]).feed, null).container.textContent,
    ).toBe("");
  });
});
