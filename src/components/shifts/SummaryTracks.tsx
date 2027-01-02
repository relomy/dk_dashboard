import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { SummaryVip } from "../../lib/shifts";
import { VipAvatar } from "../live/atoms";
import { TONE_TEXT } from "../live/presentation";
import {
  marginText,
  rowLabel,
  rowLine,
  scaleOf,
  summaryMood,
  type Scale,
} from "./summaryText";

export interface NamedVip extends SummaryVip {
  name: string;
  /** What the avatar takes its initials from, when `name` says "You". */
  lineupName: string;
  /** The VIP's place in the model, which picks their colour. */
  index: number;
}

/** The ring where the VIP was, the fading bar, and the dot where they are now. */
function Track({ vip, scale }: { vip: NamedVip; scale: Scale }) {
  const { from, to } = vip.margin;
  if (to === null) return null;
  const now = scale(to);
  const was = vip.shifted && from !== null ? scale(from) : null;
  const colour = vip.cashing ? "var(--cashing)" : "var(--non-cashing)";
  return (
    <span
      aria-hidden="true"
      data-testid="track"
      className="relative mx-4 mt-2 block h-[18px] before:absolute before:inset-x-0 before:top-[8.5px] before:h-px before:bg-border"
    >
      <i
        className="absolute -top-1 -ml-px h-[26px] w-0.5 bg-cash-line"
        style={{ left: `${scale(0)}%` }}
      />
      {was === null ? null : (
        <>
          <i
            className="absolute top-[7px] h-1 rounded-sm"
            style={{
              left: `${Math.min(was, now)}%`,
              width: `${Math.abs(was - now)}%`,
              background: `linear-gradient(${now < was ? 270 : 90}deg, transparent, ${colour})`,
            }}
          />
          <i
            data-testid="track-ring"
            className="absolute top-[4.5px] -ml-[4.5px] size-[9px] rounded-full bg-background ring-[1.5px] ring-muted-foreground ring-inset"
            style={{ left: `${was}%` }}
          />
        </>
      )}
      <i
        data-testid="track-dot"
        className="absolute top-0.5 z-10 -ml-[7px] size-3.5 rounded-full ring-2 ring-background"
        style={{ left: `${now}%`, background: colour }}
      />
    </span>
  );
}

/** The scale's three labels, above the rows. */
function Ends({ scale }: { scale: Scale }) {
  return (
    <div
      aria-hidden="true"
      className="relative mx-4 h-[22px] text-xs text-muted-foreground"
    >
      <span className="absolute left-0">not cashing</span>
      <span
        className="absolute -translate-x-1/2 font-semibold whitespace-nowrap text-cash-line"
        style={{ left: `${scale(0)}%` }}
      >
        cash line
      </span>
      <span className="absolute right-0">cashing</span>
    </div>
  );
}

/**
 * One unboxed row per VIP, drawn on the shared scale. `selected` marks the row whose detail is showing;
 * `detail` puts it under that row (phones).
 */
export function SummaryTracks({
  vips,
  selected,
  onSelect,
  detail,
}: {
  vips: NamedVip[];
  selected: string | null;
  onSelect: (key: string) => void;
  detail?: (vip: NamedVip) => ReactNode;
}) {
  const scale = scaleOf(vips);
  return (
    <div className="-mx-4 md:mx-0">
      {vips.some((vip) => vip.margin.to !== null) ? (
        <Ends scale={scale} />
      ) : null}
      <ul aria-label="VIPs">
        {vips.map((vip) => {
          const on = vip.key === selected;
          const line = rowLine(vip);
          return (
            <Fragment key={vip.key}>
              <li className="border-t">
                <button
                  type="button"
                  aria-label={rowLabel(vip.name, vip)}
                  {...(detail
                    ? { "aria-expanded": on }
                    : { "aria-current": on || undefined })}
                  onClick={() => onSelect(vip.key)}
                  className={cn(
                    "block w-full pt-2.5 pb-3 text-left [--focus-offset:-2px] hover:bg-card",
                    on && "bg-card",
                  )}
                >
                  <span className="flex items-center gap-[9px] px-4">
                    <VipAvatar
                      name={vip.lineupName}
                      index={vip.index}
                      className="size-6.5 rounded-full text-[10px]"
                    />
                    <span className="min-w-0 truncate font-semibold">
                      {vip.name}
                    </span>
                    <span
                      className={cn(
                        "ml-auto shrink-0 text-[17px] font-[650] tracking-[-0.02em]",
                        vip.margin.to === 0
                          ? TONE_TEXT.level
                          : TONE_TEXT[summaryMood(vip)],
                      )}
                    >
                      {marginText(vip.margin.to)}
                    </span>
                  </span>
                  <span className="block pt-0.5 pr-4 pl-[51px] text-[13px] leading-[18px] text-muted-foreground">
                    {line.lead === null ? null : (
                      <b className="font-medium text-foreground">
                        {line.lead}.{" "}
                      </b>
                    )}
                    {line.rest}
                  </span>
                  <Track vip={vip} scale={scale} />
                </button>
              </li>
              {detail && on ? <li>{detail(vip)}</li> : null}
            </Fragment>
          );
        })}
      </ul>
    </div>
  );
}
