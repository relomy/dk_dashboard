import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderShifts, stubFeed, vipItem } from "./shiftsRouteTestKit";

describe("the Shifts tab shell", () => {
  it("shows Summary selected, with Timeline beside it, and a panel that holds the Summary", async () => {
    await renderShifts(stubFeed([vipItem("empire")]));
    const tabs = within(screen.getByRole("tablist")).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Summary", "Timeline"]);
    expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
    ]);
    const panel = screen.getByRole("tabpanel");
    expect(panel.getAttribute("aria-labelledby")).toBe(tabs[0].id);
    expect(panel.textContent).toContain("Loading shifts...");
  });

  it("keeps the tab focusable by keyboard and shows a visible focus ring on it", async () => {
    await renderShifts(stubFeed([]));
    const tab = await screen.findByRole("tab", { name: "Summary" });
    tab.focus();
    expect(document.activeElement).toBe(tab);
    expect(tab.className).toContain("focus-visible:ring");
  });

  it("shows the not-renderable message without a tab strip for a sport with nothing to follow", async () => {
    await renderShifts(stubFeed([]), undefined, 200, "/shifts/mlb");
    expect(
      await screen.findByText(
        "There is nothing to follow live for this sport.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });
});

describe("the Shifts page", () => {
  it("shows the load error under the route title when the snapshot fails", async () => {
    await renderShifts(stubFeed([]), undefined, 500);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Shifts" })).toBeTruthy();
  });
});
