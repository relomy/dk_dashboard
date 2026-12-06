/**
 * Themes the user can pick on Settings (ADR-0007). Every theme is a dark palette: `dark` stays on <html>
 * for all of them and `data-theme` selects the token block in `src/tailwind.css`.
 * Adding a theme is one entry here plus one `.dark[data-theme="<id>"]` block there.
 */
export const THEMES = [
  { id: "dark", label: "Dark" },
  { id: "mocha", label: "Catppuccin Mocha" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export const DEFAULT_THEME_ID: ThemeId = "dark";

/** Also read by the inline script in `index.html`, which applies the theme before first paint. */
export const THEME_STORAGE_KEY = "dk_dashboard_theme";

type ThemeStorage = Pick<Storage, "getItem" | "setItem">;

export function isThemeId(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

/** A stored value as a theme; anything missing or unknown is the default. */
export function resolveThemeId(value: string | null | undefined): ThemeId {
  return isThemeId(value) ? value : DEFAULT_THEME_ID;
}

/** `globalThis.localStorage`, or null when storage is absent or blocked. */
function browserStorage(): ThemeStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** The saved theme, or the default when nothing valid is saved or storage is unavailable. */
export function readStoredTheme(
  storage: ThemeStorage | null = browserStorage(),
): ThemeId {
  try {
    return resolveThemeId(storage?.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME_ID;
  }
}

export function writeStoredTheme(
  id: ThemeId,
  storage: ThemeStorage | null = browserStorage(),
): void {
  try {
    storage?.setItem(THEME_STORAGE_KEY, id);
  } catch {
    // Storage can be blocked (private windows, site data off); the theme still applies for this visit.
  }
}

/** Selects the theme's token block. The `dark` class on <html> is left alone. */
export function applyTheme(
  id: ThemeId,
  root: Pick<HTMLElement, "dataset"> = document.documentElement,
): void {
  root.dataset.theme = id;
}
