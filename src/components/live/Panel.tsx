import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DASH, formatPoints } from "../../lib/format";
import { signedMargin, type Mood, type PanelView } from "../../lib/panel";
import type { Fact } from "../../lib/panelFacts";
import { LINEUP_COLUMN, PANEL_MOOD } from "./presentation";
import { useRolling } from "./useRolling";

const STATUS_TONE: Record<Mood, string> = {
  cashing: "text-cashing",
  "not-cashing": "text-non-cashing",
  neutral: "text-foreground",
};

/**
 * The tinted panel leading a VIP or a Train: a status line in words with a triangle that points down
 * when not cashing, the headline and points, and a line under them. `children` sits at its foot.
 */
export function Panel({
  view,
  corners,
  title,
  time,
  still = false,
  children,
}: {
  view: PanelView;
  /** The square top corners under phone tabs; absent where there are no tabs. */
  corners?: { left: boolean; right: boolean };
  title?: ReactNode;
  /** The moment the panel shows, at the right end of the status line. */
  time?: string;
  /** Figures jump to their values: a replay changes them faster than they roll. */
  still?: boolean;
  children?: ReactNode;
}) {
  const headline = useRolling(view.rollingMargin, signedMargin);
  const points = useRolling(still ? null : view.points, formatPoints);
  return (
    <section
      aria-label="Position"
      className={cn(
        LINEUP_COLUMN,
        PANEL_MOOD[view.mood],
        time !== undefined && "relative",
        "px-4 pt-4.5 pb-3.5 md:px-7 md:pt-[22px] md:pb-[18px] motion-safe:transition-colors motion-safe:duration-300",
        corners
          ? cn(
              "rounded-t-xl",
              corners.left && "rounded-tl-none",
              corners.right && "rounded-tr-none",
            )
          : // Without tabs it hangs from the top bar, so only its foot is rounded.
            "rounded-xl md:rounded-t-none",
      )}
    >
      {/* On phones the title sits at the right end of the status line. */}
      <div className="max-md:flex max-md:items-start max-md:gap-3">
        {title}
        {view.status === null ? null : (
          <p
            className={cn(
              "flex items-center gap-[7px] text-sm leading-[18px] font-semibold max-md:shrink-0 md:text-[15px]",
              STATUS_TONE[view.mood],
            )}
          >
            {view.mood === "neutral" ? null : (
              <svg
                aria-hidden="true"
                data-testid={`mood-${view.mood}`}
                viewBox="0 0 11 10"
                className={cn(
                  "h-2.5 w-[11px] shrink-0 fill-current",
                  view.mood === "not-cashing" && "rotate-180",
                )}
              >
                <path d="M5.5 0 11 10H0z" />
              </svg>
            )}
            {view.status}
          </p>
        )}
        {time === undefined ? null : (
          <p className="text-sm leading-[18px] text-(--panel-dim) max-md:ml-auto md:absolute md:top-[22px] md:right-7 md:text-[15px]">
            {time}
          </p>
        )}
      </div>
      <p className="mt-1 flex items-baseline justify-between gap-3 tabular-nums">
        <span
          ref={headline}
          className="text-[46px] leading-[50px] font-[650] tracking-[-0.045em] whitespace-nowrap max-[379px]:text-[42px] md:text-[64px] md:leading-[70px]"
        >
          {view.headline}
        </span>
        {view.points === null ? null : (
          <span
            ref={points}
            className="text-[26px] leading-[50px] font-[550] tracking-[-0.03em] md:text-[36px] md:leading-[70px]"
          >
            {formatPoints(view.points)}
          </span>
        )}
      </p>
      {view.sub === null && view.aside === null ? null : (
        <p className="flex justify-between gap-3 text-[13px] leading-[18px] text-(--panel-dim) md:text-sm">
          <span>{view.sub}</span>
          {view.aside === null ? null : (
            <span className="shrink-0">
              {view.aside.strong === null ? null : (
                <>
                  <b className="font-semibold text-foreground">
                    {view.aside.strong}
                  </b>{" "}
                </>
              )}
              {view.aside.rest}
            </span>
          )}
        </p>
      )}
      {children}
    </section>
  );
}

/** Three figures under the panel. A missing one is a dash, never zero. */
export function FactsStrip({ facts }: { facts: Fact[] }) {
  return (
    <dl
      className={cn(
        LINEUP_COLUMN,
        "grid grid-cols-[1.12fr_.9fr_1.1fr] p-4 md:px-7 md:py-[18px]",
      )}
    >
      {facts.map(({ label, value, sub, cashLineFor }) => (
        <div
          key={label}
          role="group"
          aria-label={label}
          className="min-w-0 not-first:border-l not-first:pl-3.5 md:not-first:pl-6"
        >
          <dt className="truncate text-[13px] leading-[17px] text-muted-foreground">
            {label}
          </dt>
          <dd
            className={cn(
              "text-[21px] leading-7 font-semibold tracking-[-0.025em] tabular-nums md:text-2xl md:leading-8",
              value === null && "text-muted-foreground",
            )}
          >
            {value ?? DASH}
          </dd>
          {sub === null ? null : (
            <dd
              className={cn(
                "text-xs leading-4",
                cashLineFor ? "text-cash-line" : "text-muted-foreground",
              )}
            >
              {cashLineFor ? (
                <span className="sr-only">{cashLineFor}, </span>
              ) : null}
              {sub}
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}
