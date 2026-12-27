import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  DASH,
  formatPct,
  formatPmr,
  formatPoints,
  formatRank,
  formatSigned,
} from "../../lib/format";
import { fieldCaption, leverageRows } from "../../lib/leverage";
import { ownFigure } from "../../lib/lineupRows";
import type { LiveModel } from "../../lib/liveModel";
import { haveOrFade } from "../../lib/livePresentation";
import type { LeverageFocus } from "./LeveragePanel";
import { OwnPie } from "./OwnPie";
import { vipColorClass } from "./presentation";

// The Leverage panel as the right rail draws it. Green means cashing, so Have is ink and Fade dim.

function RailSection({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: ReactNode;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <h2
        id={headingId}
        className="text-base leading-5 font-[650] tracking-[-0.015em]"
      >
        {title}
      </h2>
      {sub ? (
        <p className="mt-0.5 text-[13px] text-muted-foreground">{sub}</p>
      ) : null}
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-[13px] text-muted-foreground">{children}</p>;
}

/** A player's name and ownership remaining, between hairlines. */
function PlayerRow({
  name,
  pct,
  lead,
}: {
  name: string;
  pct: number | null;
  lead?: ReactNode;
}) {
  return (
    <li className="flex min-h-[38px] items-center border-b py-1.5 text-sm">
      {lead}
      <span className="min-w-0 flex-1 font-medium break-words">{name}</span>
      <span className="flex w-[62px] shrink-0 items-center justify-end gap-1.5 text-[13px]">
        <OwnPie pct={pct} />
        {ownFigure(pct) ?? DASH}
      </span>
    </li>
  );
}

const MARK = {
  have: { word: "Have", className: "font-semibold text-foreground" },
  fade: { word: "Fade", className: "text-muted-foreground" },
};

function SwingPlayers({
  model,
  focus,
}: {
  model: LiveModel;
  focus: LeverageFocus | null;
}) {
  const { threat } = model;
  return (
    <RailSection
      title="Swing players"
      sub={
        <>
          Unfinished, most owned
          {focus ? (
            <>
              {" "}
              — vs <span className="text-foreground">{focus.label}</span>
            </>
          ) : null}
        </>
      }
    >
      {threat.availability === "unavailable" ? (
        <Note>Swing players are unavailable for this contest.</Note>
      ) : threat.data.swingPlayers.length === 0 ? (
        <Note>No swing players right now.</Note>
      ) : (
        <ul>
          {threat.data.swingPlayers.map((player) => {
            const mark = haveOrFade(focus?.lineup ?? null, player);
            return (
              <PlayerRow
                key={player.key}
                name={player.name}
                pct={player.ownershipRemainingPct}
                lead={
                  mark ? (
                    <span
                      className={cn(
                        "w-[46px] shrink-0 text-xs",
                        MARK[mark].className,
                      )}
                    >
                      {MARK[mark].word}
                    </span>
                  ) : null
                }
              />
            );
          })}
        </ul>
      )}
    </RailSection>
  );
}

const fieldLine = "inline-block w-0.5 bg-foreground";

function LeverageVsField({
  model,
  focus,
}: {
  model: LiveModel;
  focus: LeverageFocus | null;
}) {
  const { rows, field, max } = leverageRows(model);
  return (
    <RailSection
      title="Leverage vs field"
      sub={
        rows.length === 0 ? null : field === null ? (
          "Field average unavailable."
        ) : (
          <>
            <span
              aria-hidden="true"
              className={cn(fieldLine, "mr-1.5 h-2.5")}
            />
            {`${fieldCaption(model.fieldOwnershipRemaining?.scope ?? null)} avg remaining ${formatPct(field)}`}
          </>
        )
      }
    >
      {rows.length === 0 ? (
        <Note>No VIPs to compare with the field.</Note>
      ) : (
        rows.map((row, index) => (
          <div
            key={row.vip.key}
            role="group"
            aria-label={row.vip.name}
            className="py-[9px] text-[13px]"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span
                className={cn(
                  "min-w-0 break-words",
                  row.vip.key === focus?.vipKey && "font-semibold",
                )}
              >
                {row.vip.name}
              </span>
              <span className="flex shrink-0 items-baseline gap-2">
                {row.partial ? (
                  <span
                    title="A locked or unresolved slot undercounts this VIP's remaining ownership"
                    className="text-xs text-muted-foreground"
                  >
                    Partial
                  </span>
                ) : null}
                <b className="font-semibold">
                  {row.own === null ? "Unavailable" : formatPct(row.own)}
                </b>
                {row.uniquenessDeltaPct === null ? null : (
                  <span
                    title="Uniqueness delta: positive means more unique than the field"
                    className="text-muted-foreground"
                  >
                    <span className="sr-only">Uniqueness delta </span>
                    {`${formatSigned(row.uniquenessDeltaPct)}%`}
                  </span>
                )}
              </span>
            </div>
            <div className="relative mt-[7px] h-1.5 rounded-full bg-foreground/[0.13]">
              {row.own === null ? null : (
                <div
                  className={cn("h-full rounded-full", vipColorClass(index))}
                  style={{ width: `${(row.own / max) * 100}%` }}
                />
              )}
              {row.field === null ? null : (
                <div
                  aria-hidden="true"
                  className={cn(fieldLine, "absolute -top-1 h-3.5")}
                  style={{ left: `${(row.field / max) * 100}%` }}
                />
              )}
            </div>
          </div>
        ))
      )}
    </RailSection>
  );
}

const cell = "py-1.5 text-right align-baseline";

function OwnershipLeaders({ model }: { model: LiveModel }) {
  const leaders = model.ownershipLeaders;
  return (
    <RailSection title="Ownership leaders">
      {leaders.availability === "unavailable" ? (
        <Note>Ownership leaders are unavailable for this contest.</Note>
      ) : leaders.data.entries.length === 0 ? (
        <Note>No ownership leaders yet.</Note>
      ) : (
        <table className="w-full text-[13px]">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b">
              <th className="py-1.5 text-left font-normal">
                <span className="sr-only">Rank</span>#
              </th>
              <th className="py-1.5 text-left font-normal">Entry</th>
              <th className={cn(cell, "font-normal")}>
                <span className="sr-only">Ownership remaining</span>
                <span aria-hidden="true">Own left</span>
              </th>
              <th className={cn(cell, "pl-2 font-normal")}>PMR</th>
              <th className={cn(cell, "pl-2 font-normal")}>Points</th>
            </tr>
          </thead>
          <tbody>
            {leaders.data.entries.map((entry) => (
              <tr key={entry.key} className="border-b">
                <td className="py-1.5 pr-2 align-baseline text-muted-foreground">
                  {formatRank(entry.rank)}
                </td>
                <td className="w-full max-w-0 py-1.5 align-baseline font-medium [overflow-wrap:anywhere]">
                  {entry.name ?? DASH}
                </td>
                <td className={cn(cell, "pl-2")}>
                  {formatPct(entry.ownershipRemainingPct)}
                </td>
                <td className={cn(cell, "pl-2 text-muted-foreground")}>
                  {formatPmr(entry.pmr)}
                </td>
                <td className={cn(cell, "pl-2")}>
                  {formatPoints(entry.points)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </RailSection>
  );
}

function NonCashingSummary({ model }: { model: LiveModel }) {
  const summary = model.nonCashing;
  const players =
    summary.availability === "available"
      ? summary.data.topRemainingPlayers
      : null;
  return (
    <RailSection
      title="Non-cashing summary"
      sub={
        summary.availability === "available" ? (
          <>
            {summary.data.entriesNotCashing.toLocaleString()} entries not
            cashing
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            Average PMR remaining {formatPmr(summary.data.avgPmrRemaining)}
          </>
        ) : null
      }
    >
      {summary.availability === "unavailable" ? (
        <Note>Non-cashing summary is unavailable for this contest.</Note>
      ) : players === null ? (
        <Note>Remaining players are unavailable.</Note>
      ) : players.length === 0 ? (
        <Note>No non-cashing players have a game remaining.</Note>
      ) : (
        <ul>
          {players.map((player, index) => (
            <PlayerRow
              key={`${player.name}-${index}`}
              name={player.name}
              pct={player.ownershipRemainingPct}
            />
          ))}
        </ul>
      )}
    </RailSection>
  );
}

/** Swing players, leverage against the field, the ownership leaders and the non-cashing summary. */
function LeverageRail({
  model,
  focus,
}: {
  model: LiveModel;
  focus: LeverageFocus | null;
}) {
  return (
    // Two columns while the rail sits under the centre, one beside it.
    <div className="grid items-start gap-7 md:grid-cols-2 xl:grid-cols-1">
      <SwingPlayers model={model} focus={focus} />
      <LeverageVsField model={model} focus={focus} />
      <OwnershipLeaders model={model} />
      <NonCashingSummary model={model} />
    </div>
  );
}

export default LeverageRail;
