import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { LeverageRow } from "../../lib/leverage";
import { spreadPins, wholePct } from "../../lib/leveragePhone";
import { VipAvatar } from "./atoms";

/** The bar's width before it is measured: a 360px phone's. */
const FALLBACK_WIDTH = 328;
/** Half the selected pin, and the room between pin centres that keeps their rings apart. */
const SPACING = { gap: 26, margin: 13 };
/** Half the "field 216%" label, so it stays inside the panel. */
const LABEL_HALF = 48;

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(FALLBACK_WIDTH);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const measure = () => setWidth(box.clientWidth || FALLBACK_WIDTH);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

/**
 * The selected VIP's ownership left as an amber bar, every VIP pinned above it at theirs and a mark
 * for the field. One picture with a text description; the tabs are the way between VIPs.
 */
export function LeverageLevel({
  rows,
  selected,
  field,
  max,
}: {
  /** In VIP order, so a row's place gives its colour. */
  rows: LeverageRow[];
  selected: number;
  field: number;
  max: number;
}) {
  const { ref, width } = useWidth();
  const at = (pct: number) => (pct / (max * 1.04)) * width;
  const pins = rows.flatMap((row, index) =>
    row.own === null ? [] : [{ row, index, own: row.own }],
  );
  const centres = spreadPins(
    pins.map((pin) => at(pin.own)),
    width,
    SPACING,
  );
  const own = rows[selected].own ?? 0;
  const label = `Ownership left against a field average of ${wholePct(field)}: ${pins
    .map((pin) => `${pin.row.vip.name} ${wholePct(pin.own)}`)
    .join(", ")}`;
  return (
    <div role="img" aria-label={label} className="mt-3">
      <div ref={ref} className="relative h-[74px]">
        <svg
          aria-hidden="true"
          width={width}
          height="74"
          className="absolute inset-0 overflow-visible fill-none stroke-foreground"
        >
          {pins.map((pin, i) => (
            <path
              key={pin.row.vip.key}
              d={`M${centres[i]} 24L${at(pin.own)} 40V46`}
              strokeWidth={pin.index === selected ? 1.5 : 1}
              opacity={pin.index === selected ? 1 : 0.4}
            />
          ))}
        </svg>
        <span className="absolute inset-x-0 top-[46px] h-2.5 rounded-[5px] bg-foreground/[0.13]" />
        <span
          data-bar="own"
          className="absolute top-[46px] left-0 h-2.5 rounded-l-[5px] bg-cash-line transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: at(own) }}
        />
        <span
          data-mark="field"
          className="absolute top-9 -ml-px h-[30px] w-0.5 bg-foreground"
          style={{ left: at(field) }}
        />
        {pins.map((pin, i) => (
          <span
            key={pin.row.vip.key}
            data-pin={pin.row.vip.name}
            className={cn(
              "absolute -translate-x-1/2",
              pin.index === selected ? "top-0 z-10" : "top-[3px]",
            )}
            style={{ left: centres[i] }}
          >
            <VipAvatar
              name={pin.row.vip.name}
              index={pin.index}
              className={cn(
                "rounded-full shadow-[0_0_0_2px_var(--panel-bg)]",
                pin.index === selected
                  ? "size-[26px] text-[10px]"
                  : "size-5 text-[8px]",
              )}
            />
          </span>
        ))}
      </div>
      <p
        aria-hidden="true"
        className="relative mt-1.5 h-5 text-[13px] leading-5 font-semibold whitespace-nowrap"
      >
        <span
          className="absolute -translate-x-1/2"
          style={{
            left: Math.max(LABEL_HALF, Math.min(width - LABEL_HALF, at(field))),
          }}
        >
          {`field ${wholePct(field)}`}
        </span>
      </p>
    </div>
  );
}
