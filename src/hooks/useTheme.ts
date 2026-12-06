import { useCallback, useState } from "react";
import { applyTheme, readStoredTheme, writeStoredTheme } from "../lib/theme";
import type { ThemeId } from "../lib/theme";

/** The saved theme and a setter that applies it to the document and saves it. */
export function useTheme(): {
  themeId: ThemeId;
  selectTheme: (id: ThemeId) => void;
} {
  const [themeId, setThemeId] = useState<ThemeId>(() => readStoredTheme());

  const selectTheme = useCallback((id: ThemeId) => {
    applyTheme(id);
    writeStoredTheme(id);
    setThemeId(id);
  }, []);

  return { themeId, selectTheme };
}
