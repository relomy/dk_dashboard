import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { LivePoolPlayer } from "../../lib/liveModel";
import { FuzzyMatchMark, ValueIconMark } from "./atoms";

/** The Players table's name cell: an optional chip, the name dimmed once final, and the marks. */
export function PlayerNameCell({
  player,
  chip,
  wrap = false,
}: {
  player: LivePoolPlayer;
  chip?: ReactNode;
  /** Let a long name wrap instead of widening the column. */
  wrap?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      {chip}
      <span
        className={cn(
          !wrap && "whitespace-nowrap",
          player.gameStatus === "final" && "text-muted-foreground",
        )}
      >
        {player.name}
      </span>
      <FuzzyMatchMark match={player.liveGolf?.fuzzyMatch} />
      <ValueIconMark icon={player.valueIcon} />
    </div>
  );
}
