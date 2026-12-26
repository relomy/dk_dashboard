import type { PositionView } from "../lib/recentStandings";

/** A thin bar across a finished contest's field: the paid part tinted, a marker at the user's rank. */
function PositionBar({ position }: { position: PositionView }) {
  return (
    <div
      role="img"
      aria-label={position.label}
      className="relative h-2 w-full rounded-full bg-muted"
    >
      {position.paidPct === null ? null : (
        <div
          data-testid="paid-tint"
          className="absolute inset-y-0 left-0 rounded-l-full bg-cashing/35"
          style={{ width: `${position.paidPct}%` }}
        />
      )}
      <div
        data-testid="rank-marker"
        className="absolute top-1/2 h-4 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground"
        style={{ left: `${position.markerPct}%` }}
      />
    </div>
  );
}

export default PositionBar;
