import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { json } from "./myContestsTestKit";
import {
  after,
  clockAfter,
  endedReplay,
  liveReplay,
  MINUTE,
  onlySteps,
  ready,
  seenMark,
  stubStorage,
  tenVipReplay,
  updatesAgo,
  type LiveFile,
} from "./replayLiveKit";
import {
  fullReplay,
  renderReplay,
  said,
  search,
  slider,
  stubReplay,
} from "./replayRouteKit";

beforeEach(stubStorage);

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Renders the files in turn, one per fetch, `age` after the first one's last step. */
async function open(files: LiveFile[], age = 2 * MINUTE, query = "") {
  clockAfter(files[0]!, age);
  const fetchMock = stubReplay(...files.map((file) => () => json(file)));
  renderReplay(query, files[0]!.contest_id);
  await ready();
  return () =>
    fetchMock.mock.calls.filter((call) =>
      String(call[0]).includes("/api/replay"),
    ).length;
}

const press = (key: string) => fireEvent.keyDown(slider(), { key });
const lineup = () => screen.getByRole("region", { name: "Lineup" });
const points = () => screen.getByRole("region", { name: "Turning points" });
const panel = () => screen.getByRole("region", { name: "Position" });
const backToLive = () => screen.queryByRole("button", { name: "Back to live" });
/** Two updates behind, with every other earlier step thinned away. */
const earlier = () => updatesAgo(liveReplay(), 2);
const thinned = () => {
  const file = liveReplay();
  const last = file.steps.length - 1;
  return onlySteps(
    file,
    file.steps
      .map((_, step) => step)
      .filter((step) => step % 2 === 0 || step === last),
  );
};

describe("a running contest", () => {
  it("is tagged Live, ends at now and says when it was updated", async () => {
    await open([liveReplay()]);

    expect(screen.getByText("Live")).toBeInTheDocument();
    expect(screen.queryByText(/^Final/)).not.toBeInTheDocument();
    expect(screen.getByText("Replay so far")).toBeInTheDocument();
    expect(screen.getByText(/^Updated \d/)).toBeInTheDocument();
    expect(panel()).toHaveTextContent("Now");
    expect(screen.getByText("now", { selector: "text" })).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Cashing for" }),
    ).toHaveTextContent(/%so far$/);
    expect(lineup()).toHaveTextContent("Lineupnow");
    expect(screen.queryByText(/Updates stopped/)).not.toBeInTheDocument();
    expect(screen.queryByText(/This replay stops/)).not.toBeInTheDocument();
    expect(backToLive()).not.toBeInTheDocument();
  });

  it("works with 10 VIPs", async () => {
    await open([tenVipReplay()]);

    expect(
      within(screen.getByRole("navigation", { name: "VIPs" })).getAllByRole(
        "link",
      ),
    ).toHaveLength(10);
    fireEvent.click(screen.getByRole("link", { name: /moss_index/ }));
    expect(slider()).toHaveAccessibleName(
      "Time, moss_index's margin over the cash line",
    );
    expect(screen.getByText("Live")).toBeInTheDocument();
  });

  it("lists the newest turning point first", async () => {
    await open([liveReplay()]);
    const times = within(points())
      .getAllByRole("button")
      .map((button) =>
        Date.parse(button.querySelector("time")!.getAttribute("datetime")!),
      );

    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it("follows an update when at the end, without the slider changing what it says", async () => {
    const calls = await open([earlier(), liveReplay()]);
    const before = screen.getByText(/^Updated \d/).textContent;
    expect(said()).toBe("Now");

    await after(MINUTE);

    expect(calls()).toBe(2);
    expect(screen.getByText(/^Updated \d/).textContent).not.toBe(before);
    expect(said()).toBe("Now");
    expect(slider()).toHaveAttribute("aria-valuenow", "1");
    expect(slider()).toHaveAttribute("aria-valuemax", "1");
    expect(search()).toBe("");
    expect(document.querySelector("[aria-live]")).toBeNull();
  });

  it.each([
    ["more steps", liveReplay],
    ["thinned steps", thinned],
  ])("stays on the chosen time through an update with %s", async (_, next) => {
    await open([earlier(), next()]);
    press("PageDown");
    press("PageDown");
    press("PageDown");
    await after(500);
    const chosen = said();
    const at = search();
    expect(chosen).toMatch(/^\d{1,2}:\d{2} [AP]M, /);

    await after(MINUTE);

    expect(said()).toBe(chosen);
    expect(search()).toBe(at);
    expect(backToLive()).toBeInTheDocument();

    fireEvent.click(backToLive()!);
    expect(said()).toBe("Now");
    expect(screen.getByRole("button", { name: "Play" })).toHaveFocus();
    await after(500);
    expect(search()).toBe("");
  });

  it("does not jump to the end when thinning removes the steps next to it", async () => {
    const file = liveReplay();
    const last = file.steps.length - 1;
    // Only the first step and the new end survive: the chosen time is nearest the end.
    await open([earlier(), onlySteps(file, [0, last])]);
    press("ArrowLeft");
    await after(500);

    await after(MINUTE);

    expect(slider()).toHaveAttribute("aria-valuenow", "0");
    expect(backToLive()).toBeInTheDocument();
  });

  it("keeps a drag where it is through an update", async () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(320);
    Object.assign(HTMLElement.prototype, {
      setPointerCapture: () => {},
      hasPointerCapture: () => true,
    });
    await open([earlier(), thinned()]);
    fireEvent.pointerDown(slider(), { pointerId: 1, clientX: 100 });
    // Times are said in the machine's zone, which differs between here and CI.
    const time = (at: string) =>
      new Date(at).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      });
    const dragged = "2026-10-04T18:25:00Z";
    expect(said()?.startsWith(`${time(dragged)}, `)).toBe(true);

    await after(MINUTE);
    // That step was thinned away, so the one beside it shows.
    expect(said()?.startsWith(`${time("2026-10-04T18:20:00Z")}, `)).toBe(true);

    fireEvent.lostPointerCapture(slider(), { pointerId: 1 });
    await after(500);
    expect(search()).toBe("?t=2026-10-04T18-25-00Z");
    vi.restoreAllMocks();
  });

  it("keeps playing through an update, to the new end", async () => {
    await open([earlier(), liveReplay()]);
    await after(MINUTE - 2_000);
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    await after(3_000);
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();

    // One timer per step, each set after the last has rendered.
    for (let step = 0; step < 20; step += 1) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- Each tick follows a render.
      await after(1_000);
    }

    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
    expect(said()).toBe("Now");
  });

  it("keeps the page when a refresh fails", async () => {
    const file = liveReplay();
    clockAfter(file, 2 * MINUTE);
    stubReplay(
      () => json(file),
      () => json({ error: { code: "boom", message: "boom" } }, 500),
    );
    renderReplay("", file.contest_id);
    await ready();

    await after(MINUTE);

    expect(slider()).toBeInTheDocument();
    expect(screen.queryByText(/Could not load/)).not.toBeInTheDocument();
  });
});

describe("when you last looked", () => {
  const AT = "2026-10-04T19:00:00Z";
  const marked = () => within(points()).queryByText(/^You last looked at/);

  it("marks the chart, splits the turning points and leaves the mark alone", async () => {
    const state = seenMark(liveReplay(), AT);
    await open([liveReplay()]);

    // The rule is behind the margins and its label over them, so no margin strikes it through.
    const margin = screen.getAllByTestId("turning-mark")[0]!;
    const label = screen.getByTestId("seen-label");
    expect(label).toHaveTextContent("you last looked");
    expect(
      screen.getByTestId("seen-line").compareDocumentPosition(margin),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getByText("cash line").compareDocumentPosition(label)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(marked()).toBeInTheDocument();
    const rows = within(points()).getAllByRole("listitem");
    const at = rows.indexOf(marked()!.closest("li")!);
    const time = (row: HTMLElement) =>
      Date.parse(row.querySelector("time")!.getAttribute("datetime")!);
    rows.slice(0, at).forEach((row) => {
      expect(time(row)).toBeGreaterThan(Date.parse(AT));
    });
    rows.slice(at + 1).forEach((row) => {
      expect(time(row)).toBeLessThanOrEqual(Date.parse(AT));
    });
    await after(MINUTE);
    expect(localStorage.getItem("dk_dashboard_shifts_nfl")).toBe(state);
  });

  it.each([
    ["near the start", "2026-10-04T17:10:00Z"],
    ["in the middle", AT],
    ["near the end", "2026-10-04T21:35:00Z"],
  ])("keeps the label off the time cursor, %s", async (_, seenAt) => {
    seenMark(liveReplay(), seenAt);
    await open([liveReplay()]);
    const label = screen.getByTestId("seen-label");
    const lineX = Number(screen.getByTestId("seen-line").getAttribute("x1"));
    const at = () => Number(label.getAttribute("x"));
    // jsdom lays nothing out, so the chart is 320 wide and the label about 92.
    const under = (from: number, to: number) => (x: number) =>
      x > from && x < to;
    // Where the label would sit if the cursor didn't matter.
    const struck =
      lineX > 220 ? under(lineX - 98, lineX - 6) : under(lineX + 6, lineX + 98);

    fireEvent.keyDown(screen.getByRole("slider"), { key: "Home" });
    let tried = false;
    for (let step = 0; step < liveReplay().steps.length; step += 1) {
      const cursor = Number(
        document.querySelector("line[opacity='0.8']")!.getAttribute("x1"),
      );
      const from =
        label.getAttribute("text-anchor") === "end" ? at() - 92 : at();
      expect(under(from, from + 92)(cursor)).toBe(false);
      expect(from).toBeGreaterThanOrEqual(0);
      expect(from + 92).toBeLessThanOrEqual(320);
      tried ||= struck(cursor);
      fireEvent.keyDown(screen.getByRole("slider"), { key: "ArrowRight" });
    }
    expect(tried).toBe(true);
  });

  it.each([
    ["there is no mark", () => {}],
    [
      "the mark is before the chart",
      () => seenMark(liveReplay(), "2026-10-04T16:00:00Z"),
    ],
    [
      "the mark is after the chart",
      () => seenMark(liveReplay(), "2026-10-05T16:00:00Z"),
    ],
    [
      "the mark is another contest's",
      () => seenMark(liveReplay(), AT, "Other contest"),
    ],
  ])("is left out when %s", async (_, store) => {
    store();
    await open([liveReplay()]);

    expect(screen.queryByTestId("seen-line")).not.toBeInTheDocument();
    expect(marked()).not.toBeInTheDocument();
  });
});

describe("updates that stopped", () => {
  it.each([
    ["a feed that moved on", 20 * MINUTE],
    ["a cancelled contest", 5 * 60 * MINUTE],
  ])("says when, for %s, and never calls it final", async (_, age) => {
    await open([liveReplay()], age);

    expect(screen.getByText(/^Updates stopped at \d/)).toBeInTheDocument();
    expect(screen.queryByText("Live")).not.toBeInTheDocument();
    expect(screen.queryByText(/^Final/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Updated /)).not.toBeInTheDocument();
    expect(screen.queryByText("now", { selector: "text" })).toBeNull();
    expect(panel()).not.toHaveTextContent("Now");
    expect(backToLive()).not.toBeInTheDocument();
  });

  it("looks every 5 minutes once stale, and stops after an hour", async () => {
    const calls = await open([liveReplay()], 13 * MINUTE);

    await after(4 * MINUTE);
    expect(calls()).toBe(1);
    await after(MINUTE);
    expect(calls()).toBe(2);
    await after(45 * MINUTE);
    const made = calls();
    await after(30 * MINUTE);
    expect(calls()).toBe(made);
  });

  it("turns from running to stopped on the open page", async () => {
    await open([liveReplay()], 11 * MINUTE);
    expect(screen.getByText("Live")).toBeInTheDocument();

    await after(2 * MINUTE);

    expect(screen.queryByText("Live")).not.toBeInTheDocument();
    expect(screen.getByText(/^Updates stopped at/)).toBeInTheDocument();
  });
});

describe("a contest that has ended", () => {
  it.each([
    ["with the finished file still to come", endedReplay],
    ["finished", () => ({ ...fullReplay(), live: false })],
  ])("says Final and is not refreshed, %s", async (_, file) => {
    seenMark(file(), file().steps[20]!.at);
    const calls = await open([file()]);

    expect(screen.getByText("Final")).toBeInTheDocument();
    expect(screen.getByText("Replay the slate")).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Cashing for" }),
    ).toHaveTextContent("of the slate");
    expect(screen.queryByText("Live")).not.toBeInTheDocument();
    expect(screen.queryByTestId("seen-line")).not.toBeInTheDocument();
    await after(90 * MINUTE);
    expect(calls()).toBe(1);
  });
});

describe("opened from Live", () => {
  it("goes back to Live on the chosen VIP, and keeps that on switching VIP", async () => {
    await open([liveReplay()], 2 * MINUTE, "?vip=c95&from=live");

    expect(screen.getByRole("link", { name: "‹ Live" })).toHaveAttribute(
      "href",
      "/live/nfl?view=vips&vip=c95",
    );
    fireEvent.click(screen.getByRole("link", { name: /brassline/ }));
    expect(screen.getByRole("link", { name: "‹ Live" })).toHaveAttribute(
      "href",
      "/live/nfl?view=vips&vip=c111",
    );
    expect(search()).toBe("?vip=c111&from=live");
  });

  it("links back to the start page when there is no replay", async () => {
    stubReplay(() =>
      json({ error: { code: "replay_not_found", message: "none" } }, 404),
    );
    renderReplay("?from=live", "300400");

    expect(
      await screen.findByRole("link", { name: "Back to Live" }),
    ).toHaveAttribute("href", "/");
  });
});
