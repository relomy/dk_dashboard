import { cn } from "@/lib/utils";
import type { LiveLineupPlayer } from "../../lib/liveModel";
import { playerCardView } from "../../lib/playerCardView";
import { groupLineup } from "../../lib/livePresentation";
import { FuzzyMatchMark, GameStatusDot, ValueIconMark } from "./atoms";
import { CardOwnCell, CardValuePill, PositionChip } from "./cardAtoms";

/** A locked slot hides its player, so the card shows only the slot and the locked label. */
function LockedCard({ player }: { player: LiveLineupPlayer }) {
  return (
    <li className="rounded-lg border border-dashed p-3 text-muted-foreground">
      <div className="font-mono text-[10px]">{player.slot}</div>
      <div className="font-medium">{player.name}</div>
    </li>
  );
}

/** The two-line, fixed-height lineup card: identity, game and points above; stats, ownership and value below. */
function PlayerCard({
  player,
  sport,
}: {
  player: LiveLineupPlayer;
  sport: string;
}) {
  if (player.locked) return <LockedCard player={player} />;
  const view = playerCardView(player, { sport });
  return (
    <li
      className={cn(
        "flex h-[68px] flex-col justify-between rounded-lg border bg-card px-3 py-2",
        player.gameStatus === "final" && "opacity-60",
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <PositionChip sport={sport} slot={player.slot} />
        <span className="min-w-0 truncate font-medium">{view.name}</span>
        <FuzzyMatchMark match={player.liveGolf?.fuzzyMatch} />
        <ValueIconMark icon={view.valueIcon} className="text-sm" />
        {view.matchup ? (
          <span className="shrink-0 text-[11px] text-muted-foreground">
            {view.matchup}
          </span>
        ) : null}
        {view.live ? (
          <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] text-muted-foreground">
            <GameStatusDot status="in-progress" />
            {view.clock}
          </span>
        ) : null}
        <span className="ml-auto font-mono text-lg leading-none font-semibold tabular-nums">
          {view.points}
        </span>
      </div>
      <div className="flex min-w-0 items-center gap-2 text-[11px] text-muted-foreground">
        <span className="min-w-0 flex-1 truncate">{view.statLine}</span>
        <span className="flex w-[7.5rem] shrink-0 items-center justify-end gap-1">
          <CardOwnCell own={view.own} />
          <span>{view.own.step === null ? "own" : "% own"}</span>
        </span>
        <span className="flex w-[4.5rem] shrink-0 items-center justify-end gap-1">
          <CardValuePill pill={view.pill} />
          {view.pill.state.kind === "hidden" ? null : <span>val</span>}
        </span>
      </div>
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
            <ul className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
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
