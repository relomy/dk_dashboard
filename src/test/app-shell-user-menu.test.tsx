import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { openUserMenu, renderApp, stubApi } from "./appShellTestKit";

describe("user menu", () => {
  it("holds the Profile switcher, Contests, History, Health, Settings and Sign out for a Friend", async () => {
    stubApi("friend");
    renderApp("/live/nba");
    await screen.findByRole("link", { name: /nba/i });

    const menu = openUserMenu();

    expect(within(menu).getByText(/dana/)).toBeInTheDocument();
    expect(
      within(menu).getByRole("menuitemradio", { name: "Me" }),
    ).toBeChecked();
    expect(
      within(menu).getByRole("menuitem", { name: "Contests" }),
    ).toHaveAttribute("href", "/contests");
    expect(
      within(menu).getByRole("menuitem", { name: /history/i }),
    ).toHaveAttribute("href", "/history");
    expect(
      within(menu).getByRole("menuitem", { name: /health/i }),
    ).toHaveAttribute("href", "/health");
    expect(
      within(menu).getByRole("menuitem", { name: /settings/i }),
    ).toHaveAttribute("href", "/settings");
    expect(
      within(menu).getByRole("menuitem", { name: /sign out/i }),
    ).toBeInTheDocument();
    expect(
      within(menu).queryByRole("menuitem", { name: /admin/i }),
    ).not.toBeInTheDocument();
  });

  it("adds Admin for an Owner", async () => {
    stubApi("owner");
    renderApp("/settings");
    await screen.findByRole("link", { name: /nba/i });

    const menu = openUserMenu();

    expect(
      within(menu).getByRole("menuitem", { name: /admin/i }),
    ).toHaveAttribute("href", "/admin/users");
  });

  it("signs out from the menu", async () => {
    stubApi("friend");
    renderApp("/settings");
    await screen.findByRole("link", { name: /nba/i });

    fireEvent.click(
      within(openUserMenu()).getByRole("menuitem", { name: /sign out/i }),
    );

    expect(
      await screen.findByRole("heading", { name: /sign in/i }),
    ).toBeInTheDocument();
  });
});
