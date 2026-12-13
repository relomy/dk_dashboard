// PROTOTYPE (throwaway): second row of the floating bar, G's sport / colour / width toggles.
import { COLORS, SPORTS, WIDTHS, type ColorMode, type Sport } from "./dataG";

const next = <T,>(all: readonly T[], cur: T): T =>
  all[(all.indexOf(cur) + 1) % all.length];

export function SwitcherG({
  sport,
  color,
  width,
  onChange,
}: {
  sport: Sport;
  color: ColorMode;
  width: number;
  onChange: (next: { sport?: Sport; color?: ColorMode; w?: number }) => void;
}) {
  const btn = "rounded-full bg-background/20 px-2 py-0.5";
  return (
    <div className="fixed bottom-14 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-foreground px-3 py-1.5 text-xs whitespace-nowrap text-background shadow-lg">
      <button
        type="button"
        className={btn}
        onClick={() => onChange({ sport: next(SPORTS, sport) })}
      >
        sport: {sport}
      </button>
      <button
        type="button"
        className={btn}
        onClick={() => onChange({ color: next(COLORS, color) })}
      >
        color: {color}
      </button>
      <button
        type="button"
        className={btn}
        onClick={() => onChange({ w: next(WIDTHS, width as 390) })}
      >
        w: {width}
      </button>
    </div>
  );
}
