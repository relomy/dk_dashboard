// PROTOTYPE (throwaway): floating bottom bar, variant arrows plus final/live switch.
import { useEffect } from "react";
import type { Mode } from "./data";

export function Switcher({
  keys,
  label,
  current,
  mode,
  onChange,
  onMode,
}: {
  keys: string[];
  label: string;
  current: string;
  mode: Mode;
  onChange: (key: string) => void;
  onMode: (mode: Mode) => void;
}) {
  const step = (d: number) =>
    onChange(keys[(keys.indexOf(current) + d + keys.length) % keys.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, [contenteditable]")) return;
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex whitespace-nowrap -translate-x-1/2 items-center gap-3 rounded-full bg-foreground px-4 py-2 text-sm text-background shadow-lg">
      <button
        type="button"
        aria-label="Previous variant"
        onClick={() => step(-1)}
      >
        ←
      </button>
      <span>{`${current} (${label})`}</span>
      <button type="button" aria-label="Next variant" onClick={() => step(1)}>
        →
      </button>
      <span aria-hidden="true">|</span>
      <button
        type="button"
        aria-label="Toggle live state"
        onClick={() => onMode(mode === "live" ? "final" : "live")}
      >
        {mode === "live" ? "Live" : "Final"}
      </button>
    </div>
  );
}
