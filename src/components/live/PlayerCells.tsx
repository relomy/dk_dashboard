import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { LivePoolPlayer } from "../../lib/liveModel";
import { playerLine } from "../../lib/playerList";
import { FuzzyMatchMark } from "./atoms";
import { Missing } from "./cardAtoms";
import { StatusDot } from "./PlayersPhoneRow";
import { HeatIcon } from "./rowIcons";

// What the desktop Players table draws inside its cells.

/** A figure that may be blank (not there yet) or a dash (not sent). */
export function Figure({ text }: { text: string | null }) {
  return text ?? <Missing />;
}

/** "● at CIN, 11m": the matchup, or the team when the feed has none. */
export function GameLine({ player }: { player: LivePoolPlayer }) {
  return (
    <>
      <StatusDot status={player.gameStatus} />
      <span className="truncate">
        {playerLine(player, { golf: false, showdown: false })}
      </span>
    </>
  );
}

/** The name with its marks, over `under` while the columns that line stands in for are away. */
export function PlayerNameCell({
  player,
  under,
  underClass,
}: {
  player: LivePoolPlayer;
  under: ReactNode;
  underClass: string;
}) {
  return (
    <>
      <span className="flex items-center gap-[5px] text-[15px] leading-5 font-[550]">
        <span data-row-name className="truncate">
          {player.name}
        </span>
        <FuzzyMatchMark match={player.liveGolf?.fuzzyMatch} />
        <HeatIcon icon={player.valueIcon} />
      </span>
      <span
        data-row-line
        className={cn(
          "flex items-center gap-1.5 overflow-hidden text-xs leading-4 text-muted-foreground",
          underClass,
        )}
      >
        {under}
      </span>
    </>
  );
}
