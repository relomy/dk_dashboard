import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { leverageRows, type LeverageRow } from "../../lib/leverage";
import {
  FINAL_NOTE,
  GOLF_NOTE,
  GOLF_REASON,
  groupSwing,
  leverageState,
  leverageWord,
  NO_FEED_NOTE,
  NO_FIELD_NOTE,
  NO_SWING_FEED_NOTE,
  NO_SWING_NOTE,
  NO_VIPS_NOTE,
  opensText,
  SWING_SIDES,
  swingWithPool,
  wholePct,
  type PooledSwingPlayer,
  type SwingGroup,
} from "../../lib/leverageView";
import type { LiveLineupPlayer, LiveModel } from "../../lib/liveModel";
import { baseSport } from "../../lib/playerCard";
import { Missing } from "./cardAtoms";
import { LeverageLeaders } from "./LeverageLeaders";
import { OwnPie } from "./OwnPie";
import { vipColorClass } from "./presentation";

// The Leverage view as the desktop rail draws it, in the view's own rules and words. Green means
// cashing, so Have and Fade are ink.

/** The lineup the rail's Have and Fade are measured against: the focused VIP, or the focused Train. */
export interface LeverageFocus {
  label: string;
  lineup: LiveLineupPlayer[];
}

// Two columns while the rail sits under the centre, one beside it.
const COLUMNS = "grid items-start gap-7 md:grid-cols-2 xl:grid-cols-1";

function RailSection({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string | null;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="min-w-0">
      <h2
        id={id}
        className="text-[17px] leading-[22px] font-[650] tracking-[-0.015em]"
      >
        {title}
      </h2>
      {sub ? (
        <p className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">
          {sub}
        </p>
      ) : null}
      {children}
    </section>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-[13px] leading-[19px]">{children}</p>;
}

function SwingRow({ swing }: { swing: PooledSwingPlayer }) {
  const share = swing.ownershipRemainingPct;
  return (
    <li className="flex min-h-[38px] items-center gap-2 border-b py-1.5 text-sm">
      <span className="min-w-0 flex-1 font-medium break-words">
        {swing.name}
      </span>
      <span className="flex shrink-0 items-center gap-1.5 text-[13px] tabular-nums">
        <OwnPie pct={share} />
        <span className="sr-only">share below cash </span>
        {share === null ? <Missing /> : <span>{wholePct(share)}</span>}
      </span>
    </li>
  );
}

function Group({
  group,
  name,
}: {
  group: SwingGroup<PooledSwingPlayer>;
  name: string;
}) {
  const id = useId();
  const side = group.side === "all" ? null : SWING_SIDES[group.side];
  return (
    <>
      {side ? (
        <div className="flex flex-wrap items-baseline gap-x-2 border-b pt-4 pb-1.5 text-[13px] text-muted-foreground">
          <h3 id={id} className="text-sm font-[650] text-foreground">
            {side.title}
          </h3>
          <span className="min-w-0 break-words">{side.detail(name)}</span>
        </div>
      ) : null}
      <ul
        aria-labelledby={side ? id : undefined}
        aria-label={side ? undefined : "Swing players"}
        className={side ? undefined : "mt-2.5 border-t"}
      >
        {group.players.map((swing) => (
          <SwingRow key={swing.key} swing={swing} />
        ))}
      </ul>
    </>
  );
}

function SwingPlayers({
  model,
  focus,
}: {
  model: LiveModel;
  focus: LeverageFocus | null;
}) {
  const { threat } = model;
  if (threat.availability === "unavailable")
    return <Note>{NO_SWING_FEED_NOTE}</Note>;
  const swing = swingWithPool(threat.data.swingPlayers, model.pool);
  return (
    <RailSection
      title="Swing players"
      sub="Share of entries below cash with each one"
    >
      {swing.length === 0 ? (
        <p className="mt-2.5 text-[13px] text-muted-foreground">
          {NO_SWING_NOTE}
        </p>
      ) : (
        groupSwing(focus?.lineup ?? null, swing).map((group) => (
          <Group key={group.side} group={group} name={focus?.label ?? ""} />
        ))
      )}
    </RailSection>
  );
}

/** One VIP's ownership left as a bar in their colour, with the field average marked on it. */
function VipBar({
  row,
  index,
  max,
}: {
  row: LeverageRow;
  index: number;
  max: number;
}) {
  // A little room past the largest figure, so a mark there stays on the track.
  const at = (pct: number) => `${(pct / (max * 1.04)) * 100}%`;
  return (
    <div
      role="group"
      aria-label={row.vip.name}
      className="mt-3 text-[13px] tabular-nums"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 break-words">{row.vip.name}</span>
        <span className="shrink-0 text-muted-foreground">
          {row.own === null ? null : (
            <span className="sr-only">{`${wholePct(row.own)} ownership left, `}</span>
          )}
          {leverageWord(row)}
        </span>
      </div>
      {row.own === null ? null : (
        <div
          aria-hidden="true"
          className="relative mt-[7px] h-1.5 rounded-full bg-foreground/[0.13]"
        >
          <span
            data-bar="own"
            className={cn(
              "absolute inset-y-0 left-0 rounded-full",
              vipColorClass(index),
            )}
            style={{ width: at(row.own) }}
          />
          {row.field === null ? null : (
            <span
              data-mark="field"
              className="absolute -top-1 -ml-px h-3.5 w-0.5 bg-foreground"
              style={{ left: at(row.field) }}
            />
          )}
        </div>
      )}
    </div>
  );
}

function OwnershipLeft({ model }: { model: LiveModel }) {
  const { rows, field, max } = leverageRows(model);
  const average = field ?? rows.find((row) => row.field !== null)?.field;
  if (average === undefined || average === null)
    return <Note>{NO_FIELD_NOTE}</Note>;
  return (
    <RailSection
      title="Ownership left"
      sub={`The mark is the field average, ${wholePct(average)}`}
    >
      {rows.length === 0 ? (
        <p className="mt-2.5 text-[13px] text-muted-foreground">
          {NO_VIPS_NOTE}
        </p>
      ) : (
        rows.map((row, index) => (
          <VipBar key={row.vip.key} row={row} index={index} max={max} />
        ))
      )}
    </RailSection>
  );
}

/** What is left to say when the feed cannot compare anyone: a note, then the leaders. */
function LeadersOnly({
  model,
  children,
}: {
  model: LiveModel;
  children: ReactNode;
}) {
  return (
    <div className={COLUMNS}>
      <Note>{children}</Note>
      <LeverageLeaders model={model} rail />
    </div>
  );
}

/** Before the start and once everything is final there is one note, and nothing under it. */
function Closed({ children }: { children: ReactNode }) {
  return (
    <RailSection title="Leverage">
      <p className="mt-0.5 text-[13px] leading-[19px] text-muted-foreground">
        {children}
      </p>
    </RailSection>
  );
}

/**
 * Swing players, each VIP's ownership left against the field and the entries with the most still to
 * come. Where there is nothing to compare, one note says why.
 */
function LeverageRail({
  model,
  focus,
}: {
  model: LiveModel;
  focus: LeverageFocus | null;
}) {
  const state = leverageState(model);
  if (state === "golf") {
    const note = <b className="font-semibold">{GOLF_NOTE}</b>;
    // Before the start nobody can have finished.
    return model.contest.state === "upcoming" ? (
      <Note>{note}</Note>
    ) : (
      <LeadersOnly model={model}>
        {note} <span className="text-muted-foreground">{GOLF_REASON}</span>
      </LeadersOnly>
    );
  }
  if (state === "upcoming")
    return <Closed>{opensText(baseSport(model.sport))}</Closed>;
  if (state === "final") return <Closed>{FINAL_NOTE}</Closed>;
  if (state === "no-feed") {
    return (
      <LeadersOnly model={model}>
        <b className="font-semibold">{NO_FEED_NOTE}</b>
      </LeadersOnly>
    );
  }
  return (
    <div className={COLUMNS}>
      <div className="min-w-0">
        <SwingPlayers model={model} focus={focus} />
      </div>
      <div className="grid min-w-0 gap-7">
        <OwnershipLeft model={model} />
        <LeverageLeaders model={model} rail />
      </div>
    </div>
  );
}

export default LeverageRail;
