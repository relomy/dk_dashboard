import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  completed,
  INSIDE,
  nflModel,
  OUTSIDE,
  takenAt,
} from "../lib/__tests__/shiftsTestKit";
import {
  NAME,
  recordedFeed,
  recordedFeedAt,
  renderShifts,
} from "./shiftsRouteTestKit";

const crossed = () =>
  recordedFeed(nflModel(), nflModel({ EmpireMaker2: INSIDE }));

const rows = () =>
  within(screen.getByRole("list", { name: "VIPs" })).getAllByRole("button");

function setPhone() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width"),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

function setVisibility(state: DocumentVisibilityState) {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the Summary", () => {
  it("lists a row per VIP, the crossing first with its reason", async () => {
    await renderShifts(crossed());
    const [first, ...rest] = rows();
    expect(rows().length).toBeGreaterThan(1);
    expect(first).toHaveTextContent(NAME.empire);
    expect(first).toHaveTextContent(/Moved in\. Scored/);
    expect(within(first).getByTestId("track-ring")).toBeInTheDocument();
    for (const row of rest) {
      expect(row).toHaveTextContent("No change");
      expect(within(row).queryByTestId("track-ring")).toBeNull();
    }
    expect(screen.getByText(/^Since /)).toBeInTheDocument();
  });

  it("says each row's facts in words", async () => {
    await renderShifts(crossed());
    expect(rows()[0].getAttribute("aria-label")).toMatch(
      new RegExp(
        `^${NAME.empire}\\. [\\d.]+ points clear of cash\\. was [\\d.]+ points short of cash\\. Moved in\\.`,
      ),
    );
  });

  it("says so when nothing moved, and still shows where everyone stands", async () => {
    await renderShifts(recordedFeed(nflModel()));
    expect(screen.getByText(/^Nothing has moved since /)).toBeInTheDocument();
    expect(screen.getAllByTestId("track-dot").length).toBe(rows().length);
    expect(screen.queryByTestId("track-ring")).toBeNull();
  });

  it("shows final standings without tracks once the contest completes", async () => {
    await renderShifts(recordedFeed(nflModel({}, completed)));
    // The route's own snapshot is still live, so the standings come from the comparison.
    const list = screen.getByRole("list", { name: "Final standings" });
    expect(within(list).getAllByRole("listitem").length).toBeGreaterThan(1);
    expect(list).toHaveTextContent(/cashing/i);
    expect(screen.queryByTestId("track")).toBeNull();
  });

  it("opens the players under a tapped row on a phone", async () => {
    setPhone();
    await renderShifts(crossed());
    const row = rows()[0];
    expect(row.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(row);
    expect(row.getAttribute("aria-expanded")).toBe("true");
    const detail = screen.getByRole("region", {
      name: `${NAME.empire} detail`,
    });
    expect(detail).toHaveTextContent(/No players scored since/);
    fireEvent.click(row);
    expect(screen.queryByRole("region", { name: /detail/ })).toBeNull();
  });

  it("selects the first row in a panel beside the rows on desktop", async () => {
    await renderShifts(crossed());
    const panel = screen.getByRole("region", { name: `${NAME.empire} detail` });
    expect(panel).toHaveTextContent("Moved into cashing");
    expect(rows()[0].getAttribute("aria-current")).toBe("true");
    fireEvent.click(rows()[1]);
    expect(
      screen.queryByRole("region", { name: `${NAME.empire} detail` }),
    ).toBeNull();
  });

  it("marks everything seen on opening, and keeps comparing from before through polls", async () => {
    const feed = crossed();
    await renderShifts(feed);
    expect(feed.unseenCount()).toBe(0);
    expect(rows()[0]).toHaveTextContent("Moved in.");
    act(() =>
      feed.record(
        nflModel({ EmpireMaker2: OUTSIDE }, takenAt("2026-10-04T18:46:34Z")),
        { visit: false },
      ),
    );
    expect(feed.unseenCount()).toBe(0);
    expect(rows()[0]).toHaveTextContent("Moved in, then back out.");
  });

  it("keeps the comparison through a look at the Timeline", async () => {
    const feed = crossed();
    await renderShifts(feed);
    const seenAt = feed.seenSnapshotAt();
    fireEvent.click(screen.getByRole("tab", { name: "Timeline" }));
    expect(screen.queryByRole("list", { name: "VIPs" })).toBeNull();
    expect(feed.seenSnapshotAt()).toBe(seenAt);
    fireEvent.click(screen.getByRole("tab", { name: "Summary" }));
    expect(rows()[0]).toHaveTextContent("Moved in.");
  });

  it.each([
    { minutes: 9, kept: true },
    { minutes: 10, kept: false },
  ])(
    "after $minutes minutes hidden, keeps the starting point: $kept",
    async ({ minutes, kept }) => {
      let time = Date.parse("2026-10-04T18:41:34Z");
      const feed = recordedFeedAt(
        () => time,
        nflModel(),
        nflModel({ EmpireMaker2: INSIDE }, takenAt("2026-10-04T18:43:00Z")),
      );
      await renderShifts(feed);
      const seenAt = feed.seenSnapshotAt();
      setVisibility("hidden");
      act(() => void document.dispatchEvent(new Event("visibilitychange")));
      // A poll while hidden must not count as the tab having been seen.
      time += (minutes - 1) * 60_000;
      act(() =>
        feed.record(
          nflModel({ EmpireMaker2: INSIDE }, takenAt("2026-10-04T18:46:34Z")),
          { visit: false },
        ),
      );
      time += 60_000;
      setVisibility("visible");
      act(() => void document.dispatchEvent(new Event("visibilitychange")));
      expect(rows()[0]).toHaveTextContent(kept ? "Moved in." : "No change");
      expect(feed.seenSnapshotAt() === seenAt).toBe(kept);
    },
  );

  it("keeps every dot inside its track", async () => {
    await renderShifts(crossed());
    for (const dot of screen.getAllByTestId("track-dot")) {
      const left = parseFloat(dot.style.left);
      expect(left).toBeGreaterThanOrEqual(4);
      expect(left).toBeLessThanOrEqual(96);
    }
  });

  it("leaves shifts unread while the tab is hidden, until it is visible again", async () => {
    setVisibility("hidden");
    const feed = crossed();
    await renderShifts(feed);
    expect(feed.unseenCount()).toBe(1);
    expect(rows()[0]).toHaveTextContent("Moved in.");
    setVisibility("visible");
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(feed.unseenCount()).toBe(0);
  });
});
