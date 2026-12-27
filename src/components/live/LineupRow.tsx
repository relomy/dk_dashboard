import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import type { LineupRow as Row, RowDetailItem } from "../../lib/lineupRows";
import { FuzzyMatchMark } from "./atoms";
import { Missing, PositionChip } from "./cardAtoms";
import { OwnPie } from "./OwnPie";
import { HeatIcon, LockIcon } from "./rowIcons";
import { TIER_TONE } from "./tierTone";

const GRID = "grid w-full grid-cols-[38px_minmax(0,1fr)_auto] gap-x-2.5 px-4";
export const OWN_WIDTH = "w-[58px]";
export const VALUE_WIDTH = "w-[38px]";

function toneOf(tier: RowDetailItem["tier"]): string {
  return tier && tier !== "unknown" ? TIER_TONE[tier].text : "text-foreground";
}

function Own({ row }: { row: Row }) {
  return (
    <span
      data-own={row.own === null ? "missing" : "known"}
      className={cn(
        OWN_WIDTH,
        "flex shrink-0 items-center justify-end gap-1.5 text-foreground",
      )}
    >
      <OwnPie pct={row.ownPct} />
      {/* The column labels sit outside the row, so each figure names itself. */}
      <span className="sr-only">own % </span>
      {row.own === null ? <Missing /> : <span>{row.own}</span>}
    </span>
  );
}

function Value({ row }: { row: Row }) {
  return (
    <span className={cn(VALUE_WIDTH, "shrink-0 text-right font-semibold")}>
      {row.value === "" ? null : (
        <>
          <span className="sr-only">value </span>
          {row.value === null ? (
            <Missing />
          ) : (
            <span className={toneOf(row.valueTier)}>{row.value}</span>
          )}
        </>
      )}
    </span>
  );
}

const STAT_DOT = {
  "pre-game": "border-[1.5px] border-game-pre-game",
  "in-progress": "bg-game-in-progress",
};

/** The line under a name: a status dot and a recent gain when the row has them. */
function Stat({ row }: { row: Row }) {
  return (
    <span className="min-w-0 flex-1">
      {row.statDot ? (
        <i
          aria-hidden="true"
          className={cn(
            "mr-1.5 inline-block size-[7px] rounded-full",
            STAT_DOT[row.statDot],
          )}
        />
      ) : null}
      {row.stat}
      {row.statGain ? (
        <b className="ml-1.5 font-semibold text-foreground">{row.statGain}</b>
      ) : null}
    </span>
  );
}

/** Points grow in size and weight with the score, up to the sport's cap. */
function Points({ row }: { row: Row }) {
  if (row.points === null) {
    return (
      <span className="text-right text-[17px] leading-[22px]">
        <Missing />
      </span>
    );
  }
  return (
    <span
      className={cn(
        "text-right leading-[22px] tracking-[-0.035em] tabular-nums",
        row.dimmed && "text-muted-foreground",
      )}
      style={{
        fontSize: `${17 + row.pointsScale * 11}px`,
        fontWeight: Math.round(520 + row.pointsScale * 180),
      }}
    >
      {row.points}
    </span>
  );
}

/**
 * The game beside a name; 360px takes the short form. It gets only the room the
 * name leaves: when it does not fit it wraps out of the clipped line whole,
 * rather than shortening the name or showing a fragment of itself.
 */
function Matchup({ full, short }: NonNullable<Row["matchup"]>) {
  return (
    <span className="flex h-[22px] min-w-0 grow basis-0 flex-wrap items-baseline overflow-clip">
      <i aria-hidden="true" className="w-0">
        {"\u200b"}
      </i>
      <small className="text-xs font-normal text-muted-foreground">
        {full === short ? (
          full
        ) : (
          <>
            <span className="max-[379px]:hidden">{full}</span>
            <span className="min-[380px]:hidden">{short}</span>
          </>
        )}
      </small>
    </span>
  );
}

function Name({ row }: { row: Row }) {
  return (
    <span className="flex min-w-0 items-baseline gap-[5px] text-base leading-[22px] font-[550] tracking-[-0.012em] whitespace-nowrap">
      <span
        data-row-name
        className={cn("truncate", row.dimmed && "text-muted-foreground")}
      >
        {row.name}
      </span>
      {row.captain ? (
        <span className="shrink-0 text-xs font-semibold">×1.5</span>
      ) : null}
      <FuzzyMatchMark match={row.fuzzyMatch ?? undefined} />
      <HeatIcon icon={row.valueIcon} />
      {row.team ? (
        <small className="shrink-0 text-xs font-normal text-muted-foreground">
          {row.team}
        </small>
      ) : null}
      {row.matchup ? <Matchup {...row.matchup} /> : null}
    </span>
  );
}

function Marker({ row }: { row: Row }) {
  if (row.place === undefined) {
    return (
      <PositionChip
        chip={row.chip}
        className={cn(row.locked && "border-dashed")}
      />
    );
  }
  return (
    <span
      className={cn(
        "text-[15px] leading-[22px] font-[650] tracking-[-0.02em]",
        row.dimmed && "text-muted-foreground",
      )}
    >
      {row.place ?? <Missing />}
    </span>
  );
}

/** The divider under a row: holes played in golf, else points over projection; a plain rule without either. */
function Divider({ row }: { row: Row }) {
  if (row.holes !== null) {
    return (
      <span
        aria-hidden="true"
        className="absolute right-4 bottom-0 left-16 grid h-[3px] grid-cols-[repeat(18,1fr)] gap-0.5"
      >
        {Array.from({ length: 18 }, (_, hole) => (
          <i
            key={hole}
            data-hole={hole < (row.holes ?? 0) ? "played" : "left"}
            className={cn(
              "rounded-[1px]",
              hole < (row.holes ?? 0)
                ? "bg-foreground"
                : "bg-foreground/[0.13]",
            )}
          />
        ))}
      </span>
    );
  }
  const fill =
    "absolute bottom-0 left-0 h-full rounded-r-[2px] transition-[width] duration-700 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none";
  return (
    <span
      aria-hidden="true"
      className="absolute right-4 bottom-0 left-16 h-[3px]"
    >
      <span className="absolute inset-x-0 bottom-0 h-px bg-border" />
      {row.bar ? (
        <>
          <span
            data-bar="projection"
            className={cn(fill, "bg-foreground/[0.13]")}
            style={{ width: `${row.bar.projection * 100}%` }}
          />
          <span
            data-bar="points"
            className={cn(fill, "bg-foreground")}
            style={{ width: `${row.bar.points * 100}%` }}
          />
        </>
      ) : null}
    </span>
  );
}

function Detail({ row }: { row: Row }) {
  return (
    <dl
      className={cn(
        "grid gap-x-2 pt-0.5 pr-4 pb-4 pl-16",
        row.detail.length > 3
          ? "grid-cols-[1.25fr_1fr_1fr_1fr]"
          : "grid-cols-3",
      )}
    >
      {row.detail.map((item) => (
        <div key={item.label}>
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd
            className={cn(
              "text-[15px] leading-5 font-semibold tabular-nums",
              toneOf(item.tier),
            )}
          >
            {item.text ?? <Missing />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function LockedRow({ row }: { row: Row }) {
  return (
    <li data-row-id={row.id} className="relative bg-background">
      <div className={cn(GRID, "items-center pt-[11px] pb-3")}>
        <Marker row={row} />
        <span
          data-row-name
          className="text-[15px] leading-[22px] text-muted-foreground"
        >
          {row.name}
        </span>
        <LockIcon />
      </div>
      <Divider row={row} />
    </li>
  );
}

/** A lineup row: two lines, opening on its own for the salary figures. */
export function LineupRow({ row }: { row: Row }) {
  const [open, setOpen] = useState(false);
  const detailId = useId();
  if (row.locked) return <LockedRow row={row} />;
  // With nothing under the name the row is one line, centred in the usual height.
  const oneLine = row.stat === "";
  // With no salary figures to open there is nothing to press.
  const Body = row.detail.length === 0 ? "div" : "button";
  return (
    <li
      data-row-id={row.id}
      data-dimmed={row.dimmed || undefined}
      className="relative bg-background tabular-nums"
    >
      <Body
        {...(Body === "button" && {
          type: "button" as const,
          "aria-expanded": open,
          "aria-controls": detailId,
          onClick: () => setOpen(!open),
        })}
        className={cn(
          GRID,
          "items-baseline pt-[11px] pb-3 text-left [--focus-offset:-2px]",
          Body === "button" && "active:bg-foreground/5",
          oneLine && "min-h-[68px] content-center",
        )}
      >
        <Marker row={row} />
        {oneLine ? (
          <>
            <Name row={row} />
            <span className="flex items-baseline justify-end text-[13px]">
              <Own row={row} />
              {row.noValue ? null : <Value row={row} />}
            </span>
          </>
        ) : (
          <>
            <Name row={row} />
            <Points row={row} />
            <span className="col-span-2 col-start-2 mt-[3px] flex items-start text-[13px] leading-[18px] text-muted-foreground">
              <Stat row={row} />
              <Own row={row} />
              {row.noValue ? null : <Value row={row} />}
            </span>
          </>
        )}
      </Body>
      <div
        id={detailId}
        className={cn(
          "grid transition-[grid-template-rows,visibility] duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
        style={{ visibility: open ? "visible" : "hidden" }}
      >
        <div className="min-h-0 overflow-hidden">
          <Detail row={row} />
        </div>
      </div>
      <Divider row={row} />
    </li>
  );
}
