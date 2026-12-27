import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderShifts, stubFeed, vipItem } from "./shiftsRouteTestKit";

function setVisibility(state: DocumentVisibilityState) {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the Shifts Summary page as a place shifts are shown", () => {
  it("marks every item it lists as shown", async () => {
    const feed = stubFeed([vipItem("empire"), vipItem("cubbies")]);
    await renderShifts(feed);
    expect(feed.markShown).toHaveBeenLastCalledWith([
      "vip-empire",
      "vip-cubbies",
    ]);
  });

  it("marks nothing while the tab is hidden, and not merely on its return", async () => {
    setVisibility("hidden");
    const feed = stubFeed([vipItem("empire")]);
    await renderShifts(feed);
    setVisibility("visible");
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(feed.markShown).not.toHaveBeenCalled();
  });
});
