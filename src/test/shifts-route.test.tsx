import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderShifts, stubFeed, vipItem } from "./shiftsRouteTestKit";

describe("the Shifts page shell", () => {
  it("has no tabs: the Summary sits under the heading", async () => {
    await renderShifts(stubFeed([vipItem("empire")]));
    expect(screen.getByRole("heading", { name: "Shifts" })).toBeTruthy();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.getByText("Loading shifts...")).toBeTruthy();
  });

  it("shows the not-renderable message for a sport with nothing to follow", async () => {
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
