import type { LiveLineupPlayer } from "../../lib/liveModel";

/** A locked slot hides its player, so the card shows only the slot and the locked label. */
export function LockedCard({ player }: { player: LiveLineupPlayer }) {
  return (
    <li className="rounded-lg border border-dashed p-3 text-muted-foreground">
      <div className="font-mono text-[10px]">{player.slot}</div>
      <div className="font-medium">{player.name}</div>
    </li>
  );
}
