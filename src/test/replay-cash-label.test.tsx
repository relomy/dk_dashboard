import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ReplayChart } from "../components/replay/ReplayChart";
import { replay, vip } from "../lib/__tests__/replayTestKit";
import { json } from "./myContestsTestKit";
import { fullReplay, renderReplay, slider, stubReplay } from "./replayRouteKit";

afterEach(() => vi.unstubAllGlobals());

it("moves the cash line label out of the way of a drag, and back", async () => {
  stubReplay(() => json(fullReplay()));
  renderReplay();
  const label = await screen.findByTestId("cash-label");
  const at = () => Number(label.getAttribute("x"));
  const home = at();
  // jsdom has no pointer capture, and lays the chart out at the left edge, 320 wide.
  Object.assign(slider(), {
    setPointerCapture: () => {},
    hasPointerCapture: () => true,
  });
  const drag = (type: "pointerDown" | "pointerMove", clientX: number) =>
    fireEvent[type](slider(), { clientX, pointerId: 1 });

  drag("pointerDown", home - 30);
  const away = at();
  expect(Math.abs(away - home)).toBeGreaterThanOrEqual(64);

  // Still on the label: it stays where it moved to, rather than sliding with the drag.
  drag("pointerMove", home - 10);
  expect(at()).toBe(away);

  drag("pointerMove", away < home ? 320 : 0);
  expect(at()).toBe(home);
});

it("leaves the label under the cursor when the page rests at the end", () => {
  // The margin jumps at the last step, so the label's home is the right edge.
  const data = replay({ vips: [vip({ points: [0, 10, 10, 11, 12, 90] })] });
  const chart = (step: number | null) => (
    <ReplayChart
      replay={data}
      vip={data.vips[0] ?? vip()}
      time={{
        step,
        playing: false,
        busy: false,
        param: null,
        seek: () => {},
        setDragging: () => {},
        togglePlay: () => {},
      }}
      running={false}
      seenAt={null}
    />
  );
  const { rerender } = render(chart(null));
  const label = screen.getByTestId("cash-label");
  expect(label).toHaveAttribute("x", "320");

  // The same spot reached as a chosen time is one to keep clear of.
  rerender(chart(data.steps.length - 1));
  expect(label).not.toHaveAttribute("x", "320");

  rerender(chart(null));
  expect(label).toHaveAttribute("x", "320");
});
