import type { ProgressSegment } from "../../lib/phoneSports";

/**
 * How much of the slate has been played, one segment a game, along the top bar's foot. Decorative: the game
 * line says it in words. A live game with no clock breathes instead of claiming a share.
 */
export function SlateProgress({ segments }: { segments: ProgressSegment[] }) {
  if (segments.length === 0) return null;
  return (
    <div
      aria-hidden="true"
      data-testid="slate-progress"
      className="absolute inset-x-0 -bottom-px flex h-[3px] gap-[3px]"
    >
      {segments.map(({ id, played }) =>
        played === null ? (
          <i
            key={id}
            data-played="unknown"
            className="flex-1 rounded-[2px] bg-game-in-progress opacity-45 motion-safe:animate-breathe"
          />
        ) : (
          <i
            key={id}
            data-played={Math.round(played * 100)}
            className="flex-1 overflow-hidden rounded-[2px] bg-foreground/15"
          >
            <i
              className="block h-full bg-game-in-progress motion-safe:transition-[width] motion-safe:duration-500"
              style={{ width: `${played * 100}%` }}
            />
          </i>
        ),
      )}
    </div>
  );
}
