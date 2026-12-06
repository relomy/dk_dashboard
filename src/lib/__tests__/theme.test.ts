/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME_ID,
  THEMES,
  THEME_STORAGE_KEY,
  applyTheme,
  isThemeId,
  readStoredTheme,
  resolveThemeId,
  writeStoredTheme,
} from "../theme";

function fakeStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

const brokenStorage = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

describe("theme registry", () => {
  it("lists Dark and Catppuccin Mocha, with unique ids and Dark as the default", () => {
    expect(THEMES.map((theme) => [theme.id, theme.label])).toEqual([
      ["dark", "Dark"],
      ["mocha", "Catppuccin Mocha"],
    ]);
    expect(new Set(THEMES.map((theme) => theme.id)).size).toBe(THEMES.length);
    expect(DEFAULT_THEME_ID).toBe("dark");
  });

  it("accepts only registered ids", () => {
    expect(isThemeId("mocha")).toBe(true);
    expect(isThemeId("latte")).toBe(false);
    expect(isThemeId(undefined)).toBe(false);
    expect(resolveThemeId("mocha")).toBe("mocha");
    expect(resolveThemeId("latte")).toBe("dark");
    expect(resolveThemeId("")).toBe("dark");
    expect(resolveThemeId(null)).toBe("dark");
  });
});

describe("theme persistence", () => {
  it("round-trips the saved theme", () => {
    const storage = fakeStorage();
    writeStoredTheme("mocha", storage);
    expect(storage.items.get(THEME_STORAGE_KEY)).toBe("mocha");
    expect(readStoredTheme(storage)).toBe("mocha");
  });

  it("falls back to Dark when nothing valid is saved", () => {
    expect(readStoredTheme(fakeStorage())).toBe("dark");
    expect(readStoredTheme(fakeStorage({ [THEME_STORAGE_KEY]: "latte" }))).toBe(
      "dark",
    );
    expect(readStoredTheme(fakeStorage({ [THEME_STORAGE_KEY]: "MOCHA" }))).toBe(
      "dark",
    );
  });

  it("falls back to Dark and does not throw when storage is missing or blocked", () => {
    expect(readStoredTheme(null)).toBe("dark");
    expect(readStoredTheme(brokenStorage)).toBe("dark");
    expect(() => writeStoredTheme("mocha", null)).not.toThrow();
    expect(() => writeStoredTheme("mocha", brokenStorage)).not.toThrow();
  });

  it("applies a theme as data-theme", () => {
    const root = { dataset: {} as DOMStringMap };
    applyTheme("mocha", root);
    expect(root.dataset.theme).toBe("mocha");
    applyTheme("dark", root);
    expect(root.dataset.theme).toBe("dark");
  });
});

describe("theme styles", () => {
  const css = readFileSync("src/tailwind.css", "utf8");

  /** Custom property names declared in the block that opens with `selector {`. */
  function tokensOf(selector: string): string[] {
    const start = css.indexOf(`\n${selector} {`);
    expect(start, `block for ${selector}`).toBeGreaterThan(-1);
    const body = css.slice(start, css.indexOf("\n}", start));
    return [...body.matchAll(/^\s+(--[\w-]+):/gm)]
      .map((match) => match[1])
      .sort();
  }

  it("gives every registered theme a block defining every token Dark defines", () => {
    const darkTokens = tokensOf(".dark");
    expect(darkTokens.length).toBeGreaterThan(50);
    for (const theme of THEMES.filter((item) => item.id !== DEFAULT_THEME_ID)) {
      expect(tokensOf(`.dark[data-theme="${theme.id}"]`)).toEqual(darkTokens);
    }
  });
});
