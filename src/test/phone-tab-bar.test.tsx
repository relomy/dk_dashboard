import { act, fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { load, renderLive, stubPhone } from "./liveHarness";

// The phone's floating tab bar through the Live route.

const bar = () => screen.getByRole("navigation", { name: "Live tabs" });

function scrollTo(y: number) {
  act(() => {
    Object.defineProperty(window, "scrollY", { value: y, configurable: true });
    fireEvent.scroll(window);
  });
}

describe("phone tab bar", () => {
  it("shrinks on scrolling down and returns on scrolling up, at the top and on changing tab", async () => {
    stubPhone();
    await renderLive(load());
    const shrunk = () => bar().hasAttribute("data-shrunk");

    scrollTo(300);
    expect(shrunk()).toBe(true);
    // The labels only fold away: each link keeps its name.
    expect(
      within(bar())
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Players", "VIPs", "Trains", "Leverage"]);

    scrollTo(200);
    expect(shrunk()).toBe(false);

    scrollTo(400);
    scrollTo(20);
    expect(shrunk()).toBe(false);

    scrollTo(400);
    fireEvent.click(within(bar()).getByRole("link", { name: "VIPs" }));
    expect(shrunk()).toBe(false);
    scrollTo(0);
  });

  it("stays whole near the top of the page", async () => {
    stubPhone();
    await renderLive(load());
    const shrunk = () => bar().hasAttribute("data-shrunk");

    scrollTo(0);
    scrollTo(50);
    expect(shrunk()).toBe(false);
    scrollTo(64);
    expect(shrunk()).toBe(true);
    // Back at the top by less than counts as a direction elsewhere.
    scrollTo(60);
    expect(shrunk()).toBe(false);
    scrollTo(0);
  });

  it("ignores the rubber band past the bottom of the page", async () => {
    stubPhone();
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
      window.innerHeight + 1000,
    );
    await renderLive(load());

    scrollTo(1000);
    scrollTo(1080);
    scrollTo(1000);
    expect(bar()).toHaveAttribute("data-shrunk");
    scrollTo(0);
  });
});
