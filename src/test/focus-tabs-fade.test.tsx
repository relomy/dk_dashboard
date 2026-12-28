import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import outliers from "../../public/mock/snapshots/live-mock-crowd-outliers.json";
import { renderLive, stubPhone } from "./liveHarness";
import { chips } from "./liveVipTestKit";

/** Lays the strip out: six tabs 100px wide in 320px, which jsdom cannot do itself. */
function layOut() {
  const isTab = (el: HTMLElement) => el.tagName === "A";
  const size = (name: string, value: (el: HTMLElement) => number) =>
    vi
      .spyOn(HTMLElement.prototype, name as "offsetWidth", "get")
      .mockImplementation(function (this: HTMLElement) {
        return value(this);
      });
  size("offsetWidth", (el) => (isTab(el) ? 100 : 320));
  size("offsetLeft", (el) =>
    isTab(el) ? 100 * [...(el.parentElement?.children ?? [])].indexOf(el) : 0,
  );
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(320);
  vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(600);
}

/** How far the left and right edges fade. */
function fades() {
  const mask = chips().style.maskImage;
  const match = /#000 (\d+)px, #000 calc\(100% - (\d+)px\)/.exec(mask);
  return match ? [Number(match[1]), Number(match[2])] : [0, 0];
}

function scrollTo(x: number) {
  chips().scrollLeft = x;
  fireEvent.scroll(chips());
}

describe("the phone's tab strip", () => {
  it("fades only the sides with more to scroll to, short of the selected tab", async () => {
    stubPhone();
    layOut();
    await renderLive(structuredClone(outliers), "/live/nfl?view=vips");

    // The first tab is selected, at the start.
    scrollTo(0);
    expect(fades()).toEqual([0, 40]);

    scrollTo(100);
    expect(fades()).toEqual([24, 40]);

    scrollTo(280);
    expect(fades()).toEqual([24, 0]);

    // Part of the selected tab is past the left edge, so that side does not fade.
    scrollTo(50);
    expect(fades()).toEqual([0, 40]);
  });

  it("does not fade from tablets up", async () => {
    layOut();
    await renderLive(structuredClone(outliers), "/live/nfl?view=leverage");
    const strip = screen.getByRole("navigation", { name: /leverage|vips/i });
    fireEvent.scroll(strip);

    expect(strip.style.maskImage).toBe("");
  });
});
