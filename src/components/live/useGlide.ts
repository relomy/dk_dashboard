import { useLayoutEffect, useRef } from "react";

const reducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/**
 * Slides rows from where they were to where a re-order put them. Call `remember` before changing
 * `order`; with reduced motion nothing moves.
 */
export function useGlide(order: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  const tops = useRef(new Map<string, number>());
  const rows = () =>
    ref.current?.querySelectorAll<HTMLElement>("[data-row-id]") ?? [];
  const remember = () => {
    tops.current = new Map(
      Array.from(rows(), (row) => [
        row.dataset.rowId ?? "",
        row.getBoundingClientRect().top,
      ]),
    );
  };
  useLayoutEffect(() => {
    const before = tops.current;
    tops.current = new Map();
    if (before.size === 0 || reducedMotion()) return;
    for (const row of rows()) {
      const from = before.get(row.dataset.rowId ?? "");
      if (from === undefined || typeof row.animate !== "function") continue;
      const moved = from - row.getBoundingClientRect().top;
      if (Math.abs(moved) <= 1) continue;
      row.animate(
        [{ transform: `translateY(${moved}px)` }, { transform: "none" }],
        { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    }
  }, [order]);
  return { ref, remember };
}
