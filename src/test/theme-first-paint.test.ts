import { describe, expect, it } from "vitest";
import indexHtml from "../../index.html?raw";
import { THEME_STORAGE_KEY } from "../lib/theme";

const script = /<script>([\s\S]*?)<\/script>/.exec(indexHtml)?.[1] ?? "";

/** Runs the page's inline script against a fake localStorage and document, as the browser would at parse time. */
function runFirstPaintScript(stored: string | null) {
  const root = { dataset: {} as DOMStringMap };
  const run = new Function("localStorage", "document", script) as (
    ...args: unknown[]
  ) => void;
  run(
    { getItem: (key: string) => (key === THEME_STORAGE_KEY ? stored : null) },
    { documentElement: root },
  );
  return root.dataset.theme;
}

describe("first-paint script in index.html", () => {
  it("reads the key the app writes", () => {
    expect(script).toContain(`"${THEME_STORAGE_KEY}"`);
  });

  it("applies the saved theme before the app loads", () => {
    expect(runFirstPaintScript("mocha")).toBe("mocha");
  });

  it("leaves the page on Dark when nothing is saved or the value is malformed", () => {
    expect(runFirstPaintScript(null)).toBeUndefined();
    expect(runFirstPaintScript('"><script>')).toBeUndefined();
  });

  it("leaves the page on Dark when storage is blocked", () => {
    const run = new Function("localStorage", "document", script) as (
      ...args: unknown[]
    ) => void;
    const root = { dataset: {} as DOMStringMap };
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
    };

    expect(() => run(blocked, { documentElement: root })).not.toThrow();
    expect(root.dataset.theme).toBeUndefined();
  });

  it("keeps the dark class on <html> for every theme", () => {
    expect(indexHtml).toMatch(/<html[^>]*class="dark"/);
  });
});
