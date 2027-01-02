import { CheckIcon } from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import { THEMES } from "../lib/theme";

/**
 * The Settings radio group of swatches, one per theme in the registry. Each swatch carries its theme's
 * `dark` class and `data-theme`, so the tokens inside it are that theme's own.
 */
export function ThemePicker({ labelledBy }: { labelledBy: string }) {
  const { themeId, selectTheme } = useTheme();

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className="mt-3 grid grid-cols-2 gap-2"
    >
      {THEMES.map((theme) => (
        <label
          key={theme.id}
          className="relative grid cursor-pointer rounded-xl has-checked:ring-2 has-checked:ring-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-focus"
        >
          <input
            type="radio"
            name="theme"
            value={theme.id}
            checked={theme.id === themeId}
            onChange={() => selectTheme(theme.id)}
            className="sr-only"
          />
          <span
            data-theme={theme.id}
            className="dark flex min-h-[92px] flex-col justify-between gap-2 rounded-xl border bg-background p-3 font-semibold text-foreground"
          >
            <span
              aria-hidden="true"
              className="flex h-[18px] items-center gap-1.5"
            >
              <i className="size-3.5 rounded-full bg-cashing" />
              <i className="size-3.5 rounded-full bg-game-in-progress" />
              <i className="size-3.5 rounded-full bg-secondary" />
              {theme.id === themeId ? (
                <CheckIcon className="ml-auto size-[18px]" />
              ) : null}
            </span>
            {theme.label}
          </span>
        </label>
      ))}
    </div>
  );
}
