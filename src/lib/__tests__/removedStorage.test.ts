import { expect, it } from "vitest";
import { clearRemovedStorage } from "../removedStorage";

it("clears the two Profile keys and leaves the rest", () => {
  const store = new Map([
    ["dk_dashboard_profiles", "[]"],
    ["dk_dashboard_active_profile_id", "me"],
    ["dk_dashboard_theme", "mocha"],
  ]);

  clearRemovedStorage({ removeItem: (key) => void store.delete(key) });

  expect([...store.keys()]).toEqual(["dk_dashboard_theme"]);
});

it("does not throw when storage is blocked", () => {
  const blocked = () => {
    throw new Error("blocked");
  };

  expect(() => clearRemovedStorage({ removeItem: blocked })).not.toThrow();
});
