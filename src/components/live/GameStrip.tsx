import { Fragment } from "react";
import { cn } from "@/lib/utils";
import { gameStatusText, type LiveGame } from "../../lib/liveGames";
import { PANEL_MOOD } from "./presentation";

// The slate's games: a sideways ticker on phones, a list in the rail from tablets up.

export interface GameStripProps {
  games: LiveGame[];
  snapshotAt: string;
  /** The chosen game's `id`, or null. */
  chosen: string | null;
  onChoose: (id: string) => void;
}

const nameOf = (game: LiveGame, text: string | null) =>
  [
    `${game.away} at ${game.home}`,
    // A clock alone does not say the game is on.
    game.status === "in-progress" && game.minutesLeft !== null ? "live" : null,
    text,
  ]
    .filter(Boolean)
    .join(", ");

function Matchup({ game }: { game: LiveGame }) {
  return (
    <span
      className={cn(
        "whitespace-nowrap",
        game.status === "final" && "text-muted-foreground",
      )}
    >
      {game.away}
      <span className="mx-[3px] font-normal text-muted-foreground">@</span>
      {game.home}
    </span>
  );
}

/** Filled for a live game, hollow for an upcoming one. */
function Dot({ status }: { status: LiveGame["status"] }) {
  if (status !== "in-progress" && status !== "pre-game") return null;
  return (
    <i
      aria-hidden="true"
      data-testid="game-dot"
      data-status={status}
      className={cn(
        "size-[7px] shrink-0 rounded-full",
        status === "in-progress"
          ? "bg-game-in-progress"
          : "ring-[1.5px] ring-game-pre-game ring-inset",
      )}
    />
  );
}

/** The phone's row under the top bar. */
export function GameTicker({
  games,
  snapshotAt,
  chosen,
  onChoose,
}: GameStripProps) {
  return (
    <div
      role="group"
      aria-label="Games"
      // The fade says there is more; the padding lets the last game scroll clear of it.
      className="flex overflow-x-auto border-b [mask-image:linear-gradient(90deg,#000_calc(100%-36px),transparent)] pr-9 pl-1.5 tabular-nums [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {games.map((game, index) => {
        const text = gameStatusText(game, snapshotAt);
        const previous = games[index - 1];
        return (
          <Fragment key={game.id}>
            {previous && previous.status !== game.status ? (
              <span
                aria-hidden="true"
                data-testid="game-divider"
                className="mx-[5px] my-[13px] w-px shrink-0 bg-border"
              />
            ) : null}
            <button
              type="button"
              aria-pressed={chosen === game.id}
              aria-label={nameOf(game, text)}
              onClick={() => onChoose(game.id)}
              className="relative h-[54px] shrink-0 px-[11px] text-left [--focus-offset:-2px] after:absolute after:inset-x-[11px] after:bottom-0 after:h-[3px] after:rounded-t-sm aria-pressed:after:bg-foreground"
            >
              <span className="block text-sm leading-[18px] font-semibold">
                <Matchup game={game} />
              </span>
              {/* Holds the line when the status is unknown. */}
              <span className="flex h-4 items-center gap-[5px] text-xs leading-4 whitespace-nowrap text-muted-foreground">
                <Dot status={game.status} />
                {text}
              </span>
            </button>
          </Fragment>
        );
      })}
    </div>
  );
}

/** The rail's "Games" rows, one line each. */
export function GameList({
  games,
  snapshotAt,
  chosen,
  onChoose,
}: GameStripProps) {
  return (
    <div role="group" aria-label="Games" className="flex flex-col">
      {games.map((game) => {
        const text = gameStatusText(game, snapshotAt);
        const pressed = chosen === game.id;
        return (
          <button
            key={game.id}
            type="button"
            aria-pressed={pressed}
            aria-label={nameOf(game, text)}
            onClick={() => onChoose(game.id)}
            className={cn(
              "flex h-9 shrink-0 items-center justify-between gap-2 rounded-l-[10px] pr-3.5 pl-3 text-left text-[13px] [--focus-offset:-2px]",
              pressed ? PANEL_MOOD.neutral : "hover:bg-card",
            )}
          >
            <span className="font-[550]">
              <Matchup game={game} />
            </span>
            <span
              className={cn(
                "flex items-center gap-1.5 whitespace-nowrap",
                pressed ? "text-(--panel-dim)" : "text-muted-foreground",
              )}
            >
              <Dot status={game.status} />
              {text}
            </span>
          </button>
        );
      })}
    </div>
  );
}
