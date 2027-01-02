import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderLive } from "./liveHarness";
import { renamedSport, SLATES } from "./nflSlateKit";

describe.each(SLATES)("the %s slate", (key, name) => {
  it("reads by name in the page title, with its lineup's game clock", async () => {
    await renderLive(renamedSport(key), `/live/${key}?view=vips&vip=e08`, name);

    expect(
      screen.getByRole("heading", { level: 1, name: `Live: ${name}` }),
    ).toBeInTheDocument();
    const card = screen
      .getAllByRole("listitem")
      .find((item) => within(item).queryByText("Equanimeous St. Brown"));
    expect(card).toHaveTextContent(/(?<!\d)4m/);
  });
});
