import { useLayoutEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/utils";
import { useIsPhone } from "../../hooks/useMediaQuery";
import {
  buildCrowd,
  cutNote,
  describeCrowd,
  readout,
  type CrowdData,
  type CrowdSelection,
} from "../../lib/crowd";
import { layoutCrowd, scoreAt, type CrowdLayout } from "../../lib/crowdLayout";
import { formatPoints } from "../../lib/format";
import type { LiveModel } from "../../lib/liveModel";
import { VipAvatar } from "./atoms";
import { useCrowdCanvas, useWidth } from "./useCrowdCanvas";
import { useCrowdPointer } from "./useCrowdPointer";
import { useCrowdZoom } from "./useCrowdZoom";
import { CrowdZoomButton } from "./CrowdZoomButton";

/** Dot pitch and pile height limits: the phone's, and the desktop's. */
const PHONE = { maxPitch: 9, maxHeight: 142 };
const DESKTOP = { maxPitch: 7, maxHeight: 198 };
const AXIS_GAP = 10;

const count = (value: number) => value.toLocaleString("en-US");

/** The cash line's label, under the line but clear of the counts at either end. */
function CashLabel({ x, cashLine }: { x: number; cashLine: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const label = ref.current;
    const axis = label?.parentElement;
    if (!label || !axis) return;
    const [below, above] = axis.querySelectorAll<HTMLElement>("[data-end]");
    const width = label.offsetWidth;
    const least = below ? below.offsetWidth + AXIS_GAP : 0;
    const most =
      axis.clientWidth - (above ? above.offsetWidth + AXIS_GAP : 0) - width;
    label.style.left = `${Math.max(least, Math.min(most, x - width / 2))}px`;
  });
  return (
    <span
      ref={ref}
      // Glides with the line it names.
      className="absolute font-semibold text-cash-line max-md:motion-safe:transition-[left] max-md:motion-safe:duration-750 max-md:motion-safe:ease-[cubic-bezier(0.25,1,0.5,1)]"
    >
      {`cash ${cashLine.toFixed(2)}`}
    </span>
  );
}

/** The line under the crowd: the counts either side, or the rank of the score being read. */
function Axis({
  data,
  layout,
  scrub,
}: {
  data: CrowdData;
  layout: CrowdLayout;
  scrub: number | null;
}) {
  return (
    <p className="relative mt-1.5 h-5 text-[13px] leading-5 whitespace-nowrap text-(--panel-dim) md:text-sm [&_b]:font-semibold [&_b]:text-foreground">
      <AxisText data={data} layout={layout} scrub={scrub} />
    </p>
  );
}

function AxisText({
  data,
  layout,
  scrub,
}: {
  data: CrowdData;
  layout: CrowdLayout;
  scrub: number | null;
}) {
  if (data.level)
    return (
      <span>
        {data.level.lead}
        <b>{data.level.figure}</b>
        {data.level.rest}
      </span>
    );
  if (scrub !== null) {
    const read = readout(data, scoreAt(layout, scrub, data.cashLine));
    return (
      <>
        <span>
          <b>{formatPoints(read.score)}</b> would be <b>{read.rank}</b>
        </span>
        {read.near === null ? null : (
          <span className="absolute right-0">
            {count(read.near)} within a point
          </span>
        )}
      </>
    );
  }
  if (data.cashLine === null || layout.lineX === null)
    return (
      <>
        <span>
          low <b>{formatPoints(layout.low)}</b>
        </span>
        <span className="absolute right-0">
          high <b>{formatPoints(layout.high)}</b>
        </span>
      </>
    );
  return (
    <>
      {data.sides ? (
        <span data-end>
          <b>{count(data.sides.below)}</b> below
        </span>
      ) : null}
      <CashLabel x={layout.lineX} cashLine={data.cashLine} />
      {data.sides ? (
        <span data-end className="absolute right-0">
          <b>{count(data.sides.above)}</b> above
        </span>
      ) : null}
    </>
  );
}

/**
 * Every entry as a dot at its score, piled against the cash line, with the VIPs pinned in it. The pins
 * are a pointer shortcut; the tabs and the rail are the keyboard's way to a VIP.
 */
function CrowdDrawing({
  model,
  data,
  selection,
  onPickVip,
}: {
  model: LiveModel;
  data: CrowdData;
  selection: CrowdSelection;
  onPickVip: (vip: number) => void;
}) {
  const isPhone = useIsPhone();
  const [field, width] = useWidth();
  const { zoom, other, button } = useCrowdZoom(data, selection);
  // While a zoom is held, in either view, a refresh may move the line under the dots.
  const together = button !== null;
  const layout = useMemo(() => {
    const input = {
      entries: data.entries,
      cashLine: data.cashLine,
      level: data.level !== null,
      floor: data.cut?.floor ?? null,
      width,
      together,
      ...(isPhone ? PHONE : DESKTOP),
    };
    // Both views take the taller one's height, so the button stays under the finger.
    const minHeight =
      other === undefined ? 0 : layoutCrowd({ ...input, zoom: other }).height;
    return layoutCrowd({ ...input, zoom, minHeight });
  }, [data, width, zoom, other, together, isPhone]);
  const { scrub, handlers } = useCrowdPointer({
    pins: layout.pins,
    width,
    scrubbable: data.level === null,
    onPick: onPickVip,
  });
  const canvas = useCrowdCanvas({
    layout,
    lit: selection.score,
    selectedVip: selection.vip,
    scrub,
  });
  const note = cutNote(data);
  return (
    <div className="mt-3.5 md:mt-1.5">
      {/* Pins out of range wait past the edge, clipped rather than widening the page. The room
          either side keeps the rings of those at the edges. */}
      <div className="-mx-1 overflow-x-clip px-1">
        <div
          ref={field}
          data-testid="crowd-field"
          className="relative cursor-crosshair touch-pan-y select-none"
          {...handlers}
        >
          <canvas
            ref={canvas}
            role="img"
            aria-label={describeCrowd(data, selection)}
            className="block w-full"
            style={{ height: layout.height }}
          />
          {layout.pins.map((pin) => {
            const vip = model.vips[pin.vip];
            const on = pin.vip === selection.vip;
            return (
              <span
                key={vip.key}
                data-testid="crowd-pin"
                // The drawing places it, in the same frame as its stem.
                data-pin={pin.vip}
                className={cn(
                  "pointer-events-none absolute top-0.5 left-0 -ml-3",
                  on && "z-10",
                )}
              >
                <VipAvatar
                  name={vip.name}
                  index={pin.vip}
                  className="size-6 rounded-full text-[9px] ring-2 ring-(--panel-bg)"
                />
              </span>
            );
          })}
        </div>
      </div>
      <Axis data={data} layout={layout} scrub={scrub} />
      {button === null ? null : <CrowdZoomButton {...button} />}
      {note === null ? null : (
        <p className="mt-2 flex gap-2 text-[13px] leading-[18px] text-(--panel-dim)">
          <i
            aria-hidden="true"
            className="mt-1 h-2.5 w-[18px] shrink-0 rounded-[2px] bg-[repeating-linear-gradient(135deg,var(--panel-dim)_0_1px,transparent_1px_4px)]"
          />
          <span>{note}</span>
        </p>
      )}
    </div>
  );
}

export function Crowd({
  model,
  selection,
  onPickVip,
}: {
  model: LiveModel;
  selection: CrowdSelection;
  onPickVip: (vip: number) => void;
}) {
  const data = useMemo(() => buildCrowd(model), [model]);
  if (!data)
    return (
      <p className="mt-3.5 text-xs text-(--panel-dim)">
        Crowd unavailable: the feed has no standings.
      </p>
    );
  return (
    <CrowdDrawing
      model={model}
      data={data}
      selection={selection}
      onPickVip={onPickVip}
    />
  );
}
