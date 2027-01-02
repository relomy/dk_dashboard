import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { json } from "./myContestsTestKit";
import { openUserMenu, renderApp, sportsSnapshot } from "./appShellTestKit";
import { record, stubMenu, userButton } from "./userMenuTestKit";

// The desktop's user menu, through the app's routes.

const names = (menu: HTMLElement) =>
  within(menu)
    .getAllByRole("menuitem")
    .map((item) => item.getAttribute("href") ?? item.textContent);

async function open(path = "/settings") {
  renderApp(path);
  await userButton();
  return openUserMenu();
}

const contests = (menu: HTMLElement) =>
  within(menu).getByRole("menuitem", { name: /contests/i });

describe("user menu", () => {
  it("offers a Friend Contests, Settings and Sign out, under their name and role", async () => {
    stubMenu("friend");

    const menu = await open();

    expect(names(menu)).toEqual(["/contests", "/settings", "Sign out"]);
    expect(within(menu).getByText("dana")).toBeInTheDocument();
    expect(within(menu).getByText("Friend")).toBeInTheDocument();
  });

  it("offers an Owner History, Health and Admin too", async () => {
    stubMenu("owner");

    const menu = await open();

    expect(names(menu)).toEqual([
      "/contests",
      "/settings",
      "/history",
      "/health",
      "/admin/users",
      "Sign out",
    ]);
    expect(within(menu).getByText("Owner")).toBeInTheDocument();
  });

  it("shows how often the user cashed once they have", async () => {
    stubMenu("friend", { results: record(3, 7) });

    const menu = await open();

    expect(
      await within(menu).findByText("Cashed 3 of 7, last 30 days"),
    ).toHaveClass("text-cashing!");
    expect(contests(menu)).toHaveClass("bg-panel-cashing");
  });

  it("stays neutral when no contest was cashed", async () => {
    stubMenu("friend", { results: record(0, 6) });

    const menu = await open();

    expect(
      await within(menu).findByText("Cashed 0 of 6, last 30 days"),
    ).not.toHaveClass("text-cashing!");
    expect(contests(menu)).not.toHaveClass("bg-panel-cashing");
  });

  it.each([
    {
      when: "there are no results",
      resultsResponse: () => Promise.resolve(json(record(0, 0))),
    },
    {
      when: "results are still loading",
      resultsResponse: () => new Promise<Response>(() => {}),
    },
    {
      when: "results fail to load",
      resultsResponse: () => Promise.resolve(json({}, 500)),
    },
  ])("describes Contests when $when", async ({ resultsResponse }) => {
    stubMenu("friend", { resultsResponse });

    const menu = await open();

    expect(contests(menu)).toHaveTextContent("Running, upcoming and past");
    expect(contests(menu)).not.toHaveClass("bg-panel-cashing");
  });

  it("fills in results that arrive after the menu is open", async () => {
    let arrive: (response: Response) => void = () => {};
    stubMenu("friend", {
      resultsResponse: () =>
        new Promise<Response>((resolve) => {
          arrive = resolve;
        }),
    });
    const menu = await open();
    const before = names(menu);

    arrive(json(record(1, 2)));

    expect(
      await within(menu).findByText("Cashed 1 of 2, last 30 days"),
    ).toBeInTheDocument();
    expect(names(menu)).toEqual(before);
  });

  it("says how old the data is under Health", async () => {
    stubMenu("owner", {
      snapshot: {
        ...sportsSnapshot,
        sports: { nba: sportsSnapshot.sports.nba },
      },
    });

    const menu = await open();
    const health = within(menu).getByRole("menuitem", { name: /health/i });

    expect(
      await within(health).findByText("Updated 1 min ago"),
    ).toHaveTextContent("Fresh, Updated 1 min ago");
  });

  it("says in words when the data is stale", async () => {
    stubMenu("owner", {
      snapshot: {
        ...sportsSnapshot,
        sports: { nfl: sportsSnapshot.sports.nfl },
      },
    });

    const menu = await open();
    const health = within(menu).getByRole("menuitem", { name: /health/i });

    expect(
      await within(health).findByText("Stale · updated 1 min ago"),
    ).toHaveClass("text-status-stale!");
  });

  it("says there is no data when the snapshot cannot be loaded", async () => {
    stubMenu("owner", {
      latestResponse: () => Promise.resolve(json({}, 500)),
    });
    renderApp("/settings");
    await userButton();

    const menu = openUserMenu();

    expect(await within(menu).findByText("No data")).toHaveClass(
      "text-status-error!",
    );
  });

  it("says in words when the data failed", async () => {
    stubMenu("owner");

    const menu = await open();
    const health = within(menu).getByRole("menuitem", { name: /health/i });

    expect(
      await within(health).findByText("Error · updated 1 min ago"),
    ).toHaveClass("text-status-error!");
  });

  it("signs out from the menu", async () => {
    stubMenu("friend");
    const menu = await open();

    fireEvent.click(within(menu).getByRole("menuitem", { name: /sign out/i }));

    expect(
      await screen.findByRole("heading", { name: /sign in/i }),
    ).toBeInTheDocument();
  });
});
