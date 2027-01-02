import { afterEach, expect, it, vi } from "vitest";
import { clearRemovedStorage } from "../removedStorage";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("clears the two Profile keys and leaves the rest", () => {
  const store = new Map([
    ["dk_dashboard_profiles", "[]"],
    ["dk_dashboard_active_profile_id", "me"],
    ["dk_dashboard_theme", "mocha"],
  ]);
  vi.stubGlobal("localStorage", {
    removeItem: (key: string) => void store.delete(key),
  });

  clearRemovedStorage();

  expect([...store.keys()]).toEqual(["dk_dashboard_theme"]);
});

it("does not throw when storage is blocked", () => {
  vi.stubGlobal("localStorage", {
    removeItem: () => {
      throw new Error("blocked");
    },
  });

  expect(() => clearRemovedStorage()).not.toThrow();
});
