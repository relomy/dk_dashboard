import { ChevronDown, ChevronUp } from "lucide-react";
import { useRef, type CSSProperties, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { ROW_HEIGHT, type Shown, type StageLayout } from "../../lib/finish";
import { formatPoints } from "../../lib/format";
import { Lane } from "./Lane";
import type { Mark } from "./EntryMark";

/** The room kept under the last row of a stacked picture for the paging button. */
const FOOT = 36;

function More({
  style,
  children,
  onClick,
  up,
}: {
  style: CSSProperties;
  children: string;
  onClick: () => void;
  up: boolean;
}) {
  const Icon = up ? ChevronUp : ChevronDown;
  return (
    <button
      type="button"
      onClick={onClick}
      className="absolute z-10 flex min-h-8 items-center gap-1.5 text-[13px] whitespace-nowrap text-muted-foreground hover:text-foreground"
      style={style}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {children}
    </button>
  );
}

export interface PictureProps {
  ref: RefObject<HTMLDivElement | null>;
  shown: Shown;
  layout: StageLayout | null;
  width: number;
  stacked: boolean;
  payouts: boolean;
  line: number;
  /** The winning score, named beside the way up. */
  highest: number | null;
  picked: number | null;
  animate: boolean;
  markOf: (indexes: number[], name: string | null) => Mark;
  onPage: (start: number) => void;
}

/** The cash line and the entries around one place in the standings, each a line from it. */
export function Picture({
  ref,
  shown,
  layout,
  width,
  stacked,
  payouts,
  line,
  highest,
  picked,
  animate,
  markOf,
  onPage,
}: PictureProps) {
  const list = useRef<HTMLOListElement | null>(null);
  const page = (start: number) => {
    onPage(start);
    // A paging button leaves with the last page; keep the keyboard's place in the picture.
    const button = document.activeElement;
    requestAnimationFrame(() => {
      if (button && !button.isConnected) list.current?.focus();
    });
  };
  const step = shown.rows.length - 3;
  const right = (pad: number) => ({
    right: width - (layout?.lineX ?? 0) + pad,
  });
  const left = (pad: number) => ({ left: (layout?.lineX ?? 0) + pad });
  return (
    <div
      ref={ref}
      className={cn(
        stacked ? "relative" : "absolute inset-0",
        animate && "finish-anim",
      )}
      style={stacked && layout ? { height: layout.bottom + FOOT } : undefined}
    >
      {layout ? (
        <>
          <span
            aria-hidden="true"
            className="finish-line absolute inset-y-0 w-0.5 -translate-x-1/2 bg-cash-line"
            style={{ left: layout.lineX }}
          />
          <span
            className="absolute text-[13px] font-semibold whitespace-nowrap text-cash-line"
            style={
              stacked
                ? {
                    top: layout.bottom + 8,
                    ...(layout.anyMissed ? left(10) : right(10)),
                  }
                : { top: 8, ...(layout.anyCashed ? right(12) : left(12)) }
            }
          >
            {stacked ? "cash" : "cash line"} {formatPoints(line)}
          </span>
          {shown.above > 0 ? (
            <More
              up
              onClick={() => page(shown.start - step)}
              style={{ top: 0, ...(layout.anyCashed ? left(12) : right(12)) }}
            >
              {`${shown.above} higher${stacked || highest === null ? "" : `, up to ${formatPoints(highest)}`}`}
            </More>
          ) : null}
          {layout.broken ? (
            <span
              className="absolute -translate-x-1/2 text-xs leading-4 whitespace-nowrap text-muted-foreground"
              style={{
                top: stacked ? 33 : 34,
                left:
                  layout.lineX +
                  (layout.anyCashed ? 1 : -1) *
                    (layout.broken.first + layout.broken.gap / 2),
              }}
            >
              {layout.broken.points} points
            </span>
          ) : null}
          <ol
            ref={list}
            tabIndex={-1}
            aria-label="Entries around the cash line"
          >
            {layout.lanes.map((lane) => (
              <Lane
                key={lane.row.key}
                lane={lane}
                layout={layout}
                width={width}
                stacked={stacked}
                payouts={payouts}
                picked={picked !== null && lane.row.indexes.includes(picked)}
                mark={
                  lane.row.mine
                    ? { mine: true }
                    : markOf(lane.row.indexes, lane.row.name)
                }
              />
            ))}
          </ol>
          {shown.below > 0 ? (
            <More
              up={false}
              onClick={() => page(shown.start + step)}
              style={{
                top: layout.bottom,
                ...(layout.anyMissed ? right(12) : left(12)),
              }}
            >
              {`${shown.below} lower`}
            </More>
          ) : null}
        </>
      ) : (
        <span className="block" style={{ height: ROW_HEIGHT }} />
      )}
    </div>
  );
}
