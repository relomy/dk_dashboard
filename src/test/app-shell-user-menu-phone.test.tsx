import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { useLocation, useNavigate } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { json } from "./myContestsTestKit";
import { renderApp } from "./appShellTestKit";
import { stubPhone } from "./liveHarness";
import { record, stubMenu, userButton } from "./userMenuTestKit";

// The phone's user menu sheet, through the app's routes.

const sheet = () => screen.queryByRole("dialog", { name: "User menu" });

/** The app's history, for a test to read and to go back through. */
function Back() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <button type="button" onClick={() => void navigate(-1)}>
      back from {pathname}
    </button>
  );
}

async function open(path = "/settings") {
  stubPhone();
  renderApp(path, undefined, <Back />);
  fireEvent.click(await userButton());
  return screen.findByRole("dialog", { name: "User menu" });
}

const links = (menu: HTMLElement) =>
  within(menu)
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));

describe("phone user menu", () => {
  it("gives a Friend the Contests tile and one Settings tile", async () => {
    stubMenu("friend");

    const menu = await open();

    expect(links(menu)).toEqual(["/contests", "/settings"]);
    expect(menu).toHaveTextContent("Theme, DraftKings username");
    expect(menu).toHaveTextContent("danaFriendSign out");
  });

  it("gives an Owner the other four pages as tiles", async () => {
    stubMenu("owner");

    const menu = await open();

    expect(links(menu)).toEqual([
      "/contests",
      "/settings",
      "/history",
      "/health",
      "/admin/users",
    ]);
    expect(menu).toHaveTextContent("Theme, username");
    expect(
      await within(menu).findByText("Error · 1 min ago"),
    ).toBeInTheDocument();
  });

  it("shows the record, tinted, once the user has cashed", async () => {
    stubMenu("friend", { results: record(3, 7) });

    const menu = await open();

    expect(await within(menu).findByText("3 of 7")).toHaveClass("text-cashing");
    expect(within(menu).getByRole("link", { name: /contests/i })).toHaveClass(
      "bg-panel-cashing",
    );
  });

  it("shows a record with nothing cashed in ink", async () => {
    stubMenu("friend", { results: record(0, 6) });

    const menu = await open();

    expect(await within(menu).findByText("0 of 6")).not.toHaveClass(
      "text-cashing",
    );
    expect(
      within(menu).getByRole("link", { name: /contests/i }),
    ).not.toHaveClass("bg-panel-cashing");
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

    expect(
      within(menu).getByRole("link", { name: /contests/i }),
    ).toHaveTextContent("Running, upcoming and past");
  });

  it("takes focus, and returns it to the button on Escape", async () => {
    stubMenu("friend");

    const menu = await open();
    await waitFor(() =>
      expect(
        within(menu).getByRole("link", { name: /contests/i }),
      ).toHaveFocus(),
    );
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });

    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    await waitFor(async () => expect(await userButton()).toHaveFocus());
  });

  it("closes on the way to another page, which Back leaves for the page before", async () => {
    stubMenu("friend");
    const menu = await open();

    fireEvent.click(within(menu).getByRole("link", { name: /contests/i }));
    await screen.findByText("back from /contests");
    expect(sheet()).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("back from /contests"));

    expect(await screen.findByText("back from /settings")).toBeInTheDocument();
    expect(sheet()).not.toBeInTheDocument();
  });

  it("only closes when the tile is the page on screen", async () => {
    stubMenu("friend");
    const menu = await open();

    fireEvent.click(within(menu).getByRole("link", { name: /settings/i }));

    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    expect(screen.getByText("back from /settings")).toBeInTheDocument();
  });

  it("closes on the phone's Back button and stays on the page", async () => {
    stubMenu("friend");
    await open();

    fireEvent.click(screen.getByText("back from /settings"));

    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    expect(screen.getByText("back from /settings")).toBeInTheDocument();
  });

  it("signs out from the sheet", async () => {
    stubMenu("friend");
    const menu = await open();

    fireEvent.click(within(menu).getByRole("button", { name: "Sign out" }));

    expect(
      await screen.findByRole("heading", { name: /sign in/i }),
    ).toBeInTheDocument();
  });
});
