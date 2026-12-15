import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import type { LiveLineupPlayer } from "../../lib/liveModel";
import { isGolfSport, playerCardView } from "../../lib/liveModel";
import { groupLineup } from "../../lib/livePresentation";
import { GameStatusDot, ValueIconMark } from "./atoms";
import { CardOwnCell, CardValuePill, PositionChip } from "./cardAtoms";
import {
  CARD_HEIGHT,
  OWN_COLUMN_WIDTH,
  POINTS_TEXT,
  VALUE_COLUMN_WIDTH,
} from "./cardLayout";
import { GolfPlayerCard } from "./GolfPlayerCard";
import { LockedCard } from "./LockedCard";

/** The two-line, fixed-height lineup card: identity, game and points above; stats, ownership and value below. */
function PlayerCard({
  player,
  sport,
}: {
  player: LiveLineupPlayer;
  sport: string;
}) {
  if (player.locked) return <LockedCard player={player} />;
  // Every golf sport keeps its own card until #239 designs the golf lineup card.
  if (isGolfSport(sport)) {
    return <GolfPlayerCard player={player} />;
  }
  return <ExpandableCard player={player} sport={sport} />;
}

/** The card as a button that opens a third line; each card keeps its own open state. */
function ExpandableCard({
  player,
  sport,
}: {
  player: LiveLineupPlayer;
  sport: string;
}) {
  const [open, setOpen] = useState(false);
  const detailId = useId();
  const view = playerCardView(player, { sport });
  const { detail } = view;
  return (
    <li
      className={cn(
        open ? "min-h-[68px]" : CARD_HEIGHT,
        "rounded-lg border bg-card",
        view.dimmed && "opacity-60",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? detailId : undefined}
        onClick={() => setOpen(!open)}
        className="flex h-full min-h-[66px] w-full flex-col justify-between rounded-lg px-3 py-2 text-left [--focus-offset:-2px]"
      >
        <span className="flex w-full min-w-0 items-center gap-2">
          <PositionChip chip={view.chip} />
          <span className="min-w-0 truncate font-medium">{view.name}</span>
          <ValueIconMark icon={view.valueIcon} className="text-sm" />
          {view.matchup ? (
            <span className="shrink-0 text-[11px] text-muted-foreground">
              {view.matchupShort === view.matchup ? (
                view.matchup
              ) : (
                <>
                  <span className="max-[379px]:hidden">{view.matchup}</span>
                  <span aria-hidden className="min-[380px]:hidden">
                    {view.matchupShort}
                  </span>
                </>
              )}
            </span>
          ) : null}
          {view.live ? (
            <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] text-muted-foreground">
              <GameStatusDot status="in-progress" />
              {view.clock}
            </span>
          ) : null}
          <span
            className={cn(
              "ml-auto font-mono leading-none tabular-nums",
              POINTS_TEXT,
            )}
          >
            {view.points}
          </span>
        </span>
        <span className="flex w-full min-w-0 items-center gap-2 text-[11px] text-muted-foreground">
          <span
            className={cn(
              "min-w-0 flex-1 truncate",
              view.statLine?.placeholder && "text-muted-foreground/60",
            )}
          >
            {view.statLine?.text}
          </span>
          <span
            className={cn(
              OWN_COLUMN_WIDTH,
              "flex shrink-0 items-center justify-end gap-1",
            )}
          >
            <CardOwnCell own={view.own} />
            <span>{view.own.label}</span>
          </span>
          <span
            className={cn(
              VALUE_COLUMN_WIDTH,
              "flex shrink-0 items-center justify-end gap-1",
            )}
          >
            <CardValuePill pill={view.pill} />
            {view.pill.label ? <span>{view.pill.label}</span> : null}
          </span>
        </span>
      </button>
      {open ? (
        <div
          id={detailId}
          className="space-y-0.5 px-3 pb-2 text-[11px] text-muted-foreground"
        >
          {detail.line ? (
            <p className="font-mono text-foreground">{detail.line}</p>
          ) : null}
          {detail.captainHint ? <p>{detail.captainHint}</p> : null}
          {detail.legend ? <p>{detail.legend}</p> : null}
        </div>
      ) : null}
    </li>
  );
}

/** A lineup as Playing now / Yet to play / Done groups of player cards; finished players are dimmed. */
function LineupGroups({
  players,
  sport,
}: {
  players: LiveLineupPlayer[];
  sport: string;
}) {
  return (
    <div className="mt-6 space-y-6">
      {groupLineup(players).map((group) => {
        const headingId = `lineup-group-${group.gameStatus}`;
        return (
          <section key={group.gameStatus} aria-labelledby={headingId}>
            <h3
              id={headingId}
              className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-widest text-muted-foreground uppercase"
            >
              <GameStatusDot status={group.gameStatus} />
              {`${group.label} · ${group.players.length}`}
            </h3>
            <ul className="grid grid-cols-1 items-start gap-2 sm:grid-cols-2 2xl:grid-cols-3">
              {group.players.map((player) => (
                <PlayerCard key={player.key} player={player} sport={sport} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export default LineupGroups;
