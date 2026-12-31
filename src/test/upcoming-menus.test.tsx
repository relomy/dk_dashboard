import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { stubPhone } from "./liveHarness";
import { renderApp, sportsSnapshot, stubApi } from "./appShellTestKit";

// `renderApp` pins the clock a minute after 2026-10-03T20:48:31Z.
const entry = (id: string, sport: string) => ({
  contest_id: id,
  contest_key: `${sport}:${id}`,
  draftkings_sport: sport.toUpperCase(),
  draftkings_url: `https://www.draftkings.com/contest/gamecenter/${id}#/`,
  name: `${sport} contest`,
  start_time: "2026-10-03T23:00:00Z",
  vips: [],
  vips_complete: true,
});

const snapshot = {
  ...sportsSnapshot,
  upcoming_contests: { nfl: entry("1", "nfl"), nhl: entry("2", "nhl") },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

it("marks the sports with an upcoming contest in the tabs, one without data included", async () => {
  stubApi("friend", snapshot);
  renderApp("/settings");

  const tabs = await screen.findByRole("navigation", { name: /sports/i });
  const nhl = await within(tabs).findByRole("link", { name: /nhl/i });
  expect(nhl).toHaveAccessibleName("nhl, upcoming contest");
  expect(within(tabs).getByRole("link", { name: /nfl/i })).toHaveAccessibleName(
    /upcoming contest/,
  );
  expect(
    within(tabs).getByRole("link", { name: /nba/i }),
  ).not.toHaveAccessibleName(/upcoming/);
});

it("lists them in the phone's sport sheet", async () => {
  stubPhone();
  stubApi("friend", snapshot);
  renderApp("/settings");

  fireEvent.click(await screen.findByRole("button", { name: /DK\/LIVE/ }));
  const sheet = await screen.findByRole("dialog");
  expect(
    await within(sheet).findByRole("link", { name: /nhl/i }),
  ).toHaveTextContent(/Starts today/);
  expect(within(sheet).getByRole("link", { name: /nfl/i })).toHaveTextContent(
    /Next: today/,
  );
});

it("keeps the start of a sport with only an upcoming contest on the phone bar", async () => {
  stubPhone();
  stubApi("friend", snapshot);
  renderApp("/live/nhl");

  await waitFor(() =>
    expect(screen.getByRole("button", { name: /^nhl/i })).toHaveTextContent(
      /Starts today/,
    ),
  );
});

it("keeps the other contest's game line off the phone bar on Today", async () => {
  stubPhone();
  stubApi("friend", {
    ...sportsSnapshot,
    upcoming_contests: { nba: entry("9", "nba") },
  });
  renderApp("/live/nba?contest=9");

  const bar = await screen.findByRole("button", { name: /^nba/i });
  await screen.findByRole("region", { name: "Upcoming contest" });
  expect(bar).toHaveTextContent(/^NBA\+2, 2 other sports$/);

  fireEvent.click(
    within(screen.getByRole("navigation", { name: "Contests" })).getByRole(
      "link",
      { name: /earlier|night|final/i },
    ),
  );
  expect(bar).not.toHaveTextContent(/^NBA\+2, 2 other sports$/);
});
