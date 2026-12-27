import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Vitest runs without `globals`, so Testing Library's automatic cleanup never registers.
// Without this, a test that renders and never unmounts leaves React work (passive-effect flushes
// scheduled with setImmediate) that can fire after jsdom is torn down: "window is not defined".
afterEach(cleanup);

// jsdom shims for Radix UI (shadcn primitives). jsdom implements none of these.
// Without them, opening a Select, Tooltip, ScrollArea or similar overlay throws.

// jsdom has no canvas and logs an error for every attempt. The crowd skips drawing without a context.
HTMLCanvasElement.prototype.getContext = () => null;

// Select and other pointer-driven widgets probe pointer capture.
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
}
if (!Element.prototype.setPointerCapture) {
  Element.prototype.setPointerCapture = () => {};
}
if (!Element.prototype.releasePointerCapture) {
  Element.prototype.releasePointerCapture = () => {};
}

// Select scrolls the highlighted option into view.
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

// Tooltip, ScrollArea and Popper-based overlays observe element size.
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// Responsive helpers (and some Radix internals) read matchMedia.
if (typeof window.matchMedia === "undefined") {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });
}
