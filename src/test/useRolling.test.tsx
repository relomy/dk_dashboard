import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useRolling } from "../components/live/useRolling";

const whole = (value: number) => String(Math.round(value));

function Figure({ value }: { value: number }) {
  const ref = useRolling(value, whole);
  return (
    <span ref={ref} role="status">
      {whole(value)}
    </span>
  );
}

/** Runs the hook from 0 to 100 and reports what shows at each frame time, in ms after the change. */
function roll(reduceMotion: boolean) {
  vi.stubGlobal("matchMedia", () => ({ matches: !reduceMotion }));
  vi.spyOn(performance, "now").mockReturnValue(0);
  let frame: ((time: number) => void) | undefined;
  vi.stubGlobal("requestAnimationFrame", (next: (time: number) => void) => {
    frame = next;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const { rerender } = render(<Figure value={0} />);
  rerender(<Figure value={100} />);
  return (time: number) => {
    frame?.(time);
    return screen.getByRole("status").textContent;
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

it("rolls from the last value to the new one over 650ms, easing out", () => {
  const at = roll(false);

  expect(screen.getByRole("status")).toHaveTextContent("0");
  expect(at(325)).toBe("88");
  expect(at(650)).toBe("100");
});

it("jumps when motion is reduced", () => {
  roll(true);

  expect(screen.getByRole("status")).toHaveTextContent("100");
});
