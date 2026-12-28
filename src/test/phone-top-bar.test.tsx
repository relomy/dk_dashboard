import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderApp, stubApi } from "./appShellTestKit";
import { stubPhone } from "./liveHarness";
import { phoneSnapshot, SNAPSHOT_AT } from "./phoneSportsTestKit";

// The phone's top bar and sport sheet, through the app's routes.

const banner = () => screen.getByRole("banner");
const switcher = () =>
  within(banner()).getByRole("button", { name: /NFL|NBA|Golf|DK\/LIVE/ });

async function open(path: string, snapshot = phoneSnapshot(), age = 60_000) {
  stubPhone();
  stubApi("friend", snapshot);
  renderApp(path);
  vi.spyOn(Date, "now").mockReturnValue(Date.parse(SNAPSHOT_AT) + age);
  await within(await screen.findByRole("banner")).findByRole("button", {
    name: /\+\d|DK\/LIVE|Live/,
  });
}

function swipe(across: number) {
  const name = switcher();
  fireEvent.pointerDown(name, { clientX: 200, clientY: 20 });
  fireEvent.pointerUp(name, { clientX: 200 + across, clientY: 20 });
  fireEvent.click(name, { detail: 1 });
}

const sheet = () => screen.queryByRole("dialog", { name: "Choose a sport" });
const at = () =>
  within(banner()).getByRole("button", { name: /NFL|NBA|Golf/ }).textContent;

describe("phone top bar", () => {
  it("names the sport with its game line, without the logo, sport tabs or cash line", async () => {
    await open("/live/nflshowdown");

    await waitFor(() => expect(at()).toContain("NFL Showdown"));
    expect(at()).toContain("+2, 2 other sports");
    expect(at()).toContain("JAX at DAL, 45m left");
    expect(within(banner()).queryByText("DK/LIVE")).not.toBeInTheDocument();
    expect(within(banner()).queryByRole("navigation")).not.toBeInTheDocument();
    expect(banner()).not.toHaveTextContent(/cash/i);
  });

  it("shows no count with one sport", async () => {
    const snapshot = phoneSnapshot();
    snapshot.sports = { nflshowdown: snapshot.sports.nflshowdown! };
    stubPhone();
    stubApi("friend", snapshot);
    renderApp("/live/nflshowdown");

    await waitFor(() => expect(switcher()).toHaveTextContent("NFL Showdown"));
    expect(switcher()).not.toHaveTextContent("+");
  });

  it("opens a sheet of sports, live first then finished, and returns focus on Escape", async () => {
    await open("/live/nflshowdown");
    await waitFor(() => expect(at()).toContain("JAX at DAL"));

    const trigger = switcher();
    fireEvent.click(trigger);
    const dialog = sheet()!;
    expect(
      within(dialog)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(["Live", "Finished"]);
    expect(
      within(dialog)
        .getAllByRole("link")
        .map((link) => [link.getAttribute("href"), link.textContent]),
    ).toEqual([
      [
        "/live/nflshowdown",
        "NFL ShowdownLive, JAX at DAL, 45m left1 of 2 cashingcash 100.00",
      ],
      ["/live/nba", expect.stringMatching(/^NBALive, 1 game live/)],
      [
        "/live/nfl",
        expect.stringMatching(/^NFLFinished .*1 of 2 cashedcash 100\.00$/),
      ],
      ["/sport/nflshowdown", "All contests"],
    ]);
    expect(
      within(dialog).getByRole("link", { name: /NFL Showdown/ }),
    ).toHaveAttribute("aria-current", "page");
    expect(dialog.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("switches sport from the sheet", async () => {
    await open("/live/nflshowdown?view=vips");
    await waitFor(() => expect(at()).toContain("JAX at DAL"));

    fireEvent.click(switcher());
    const row = within(sheet()!).getByRole("link", { name: /^NBA/ });
    expect(row).toHaveAttribute("href", "/live/nba?view=vips");
    fireEvent.click(row);

    await waitFor(() => expect(at()).toContain("NBA"));
    expect(sheet()).not.toBeInTheDocument();
  });

  it("switches sport on a swipe, in the sheet's order, and ignores a scroll", async () => {
    await open("/live/nflshowdown");
    await waitFor(() => expect(at()).toContain("JAX at DAL"));

    // A touch that scrolls the page is cancelled, with no click.
    fireEvent.pointerDown(switcher(), { clientX: 200, clientY: 20 });
    fireEvent.pointerCancel(switcher());
    expect(at()).toContain("NFL Showdown");

    swipe(-60);
    await waitFor(() => expect(at()).toContain("NBA"));
    expect(sheet()).not.toBeInTheDocument();

    swipe(60);
    await waitFor(() => expect(at()).toContain("NFL Showdown"));
  });

  it.each([
    ["mostly vertical drag", -60, 90],
    ["drag under 36px", -30, 0],
  ])("does not switch sport on a %s", async (_, across, down) => {
    await open("/live/nflshowdown");
    await waitFor(() => expect(at()).toContain("JAX at DAL"));

    fireEvent.pointerDown(switcher(), { clientX: 200, clientY: 20 });
    fireEvent.pointerUp(switcher(), {
      clientX: 200 + across,
      clientY: 20 + down,
    });
    expect(at()).toContain("NFL Showdown");
  });

  it("opens on a keyboard activation after a swipe that sent no click", async () => {
    await open("/live/nflshowdown");
    await waitFor(() => expect(at()).toContain("JAX at DAL"));

    fireEvent.pointerDown(switcher(), { clientX: 200, clientY: 20 });
    fireEvent.pointerUp(switcher(), { clientX: 140, clientY: 20 });
    await waitFor(() => expect(at()).toContain("NBA"));
    // A keyboard or screen reader click counts no presses.
    fireEvent.click(switcher(), { detail: 0 });
    expect(sheet()).toBeInTheDocument();
  });

  it("states a data error in words", async () => {
    const snapshot = phoneSnapshot();
    snapshot.sports.nflshowdown!.status = "error";
    await open("/live/nflshowdown", snapshot);

    await waitFor(() => expect(at()).toContain("JAX at DAL · Data error"));
    expect(screen.queryByTestId("slate-progress")).not.toBeInTheDocument();
  });

  it("reads DK/LIVE on a page with no sport, with nothing selected in the sheet", async () => {
    await open("/settings");

    await waitFor(() => expect(switcher()).toHaveTextContent(/^DK\/LIVE$/));
    expect(screen.queryByTestId("slate-progress")).not.toBeInTheDocument();
    fireEvent.click(switcher());
    expect(
      within(sheet()!)
        .getAllByRole("link")
        .filter((link) => link.hasAttribute("aria-current")),
    ).toEqual([]);
  });

  it("states stale data in words, stops the dot and drops the clock and progress line", async () => {
    await open("/live/nflshowdown", phoneSnapshot(), 3_600_000);

    await waitFor(() => expect(at()).toContain("Stale data"));
    expect(at()).toContain("JAX at DAL · Stale data");
    expect(at()).not.toContain("left");
    expect(within(banner()).getByTestId("live-dot")).toHaveAttribute(
      "data-still",
      "true",
    );
    expect(screen.queryByTestId("slate-progress")).not.toBeInTheDocument();
  });

  it("shows how much of the game is played, hidden from screen readers", async () => {
    await open("/live/nflshowdown");

    const line = await screen.findByTestId("slate-progress");
    expect(line).toHaveAttribute("aria-hidden", "true");
    expect(line.children).toHaveLength(1);
    expect(line.firstElementChild).toHaveAttribute("data-played", "25");
  });

  it("shows no progress line for one game with no known clock", async () => {
    const snapshot = phoneSnapshot();
    for (const player of snapshot.sports.nflshowdown!.players) {
      delete player.time_remaining_minutes;
    }
    await open("/live/nflshowdown", snapshot);

    await waitFor(() => expect(at()).toContain("JAX at DAL, live"));
    expect(screen.queryByTestId("slate-progress")).not.toBeInTheDocument();
  });
});
