import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { FocusTabs } from "../components/live/FocusTabs";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("centres the selected tab again when the strip's width changes, as on rotating", () => {
  let resized = () => {};
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  let width = 400;
  vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(
    () => width,
  );
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockReturnValue(600);

  const { getByRole } = render(
    <MemoryRouter>
      <FocusTabs
        label="VIPs"
        activeKey="d"
        tabs={["a", "b", "c", "d"].map((key) => ({
          key,
          search: `?vip=${key}`,
          title: key,
          word: "Level",
          tone: "neutral" as const,
          mood: "neutral" as const,
        }))}
      />
    </MemoryRouter>,
  );
  const strip = getByRole("navigation");
  expect(strip.scrollLeft).toBe(450);

  // A new height alone leaves a hand-scrolled strip where it is.
  strip.scrollLeft = 20;
  resized();
  expect(strip.scrollLeft).toBe(20);

  width = 700;
  resized();
  expect(strip.scrollLeft).toBe(300);
});
