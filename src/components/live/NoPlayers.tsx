import type { LiveGame } from "../../lib/liveGames";

/**
 * Why the Players view lists nobody. `unrevealed` is the chosen game when the pool holds none of
 * its players; else a filter or a search left nothing.
 */
function NoPlayers({
  search,
  unrevealed,
}: {
  search: string;
  unrevealed: LiveGame | null;
}) {
  if (unrevealed)
    return `No players revealed for ${unrevealed.away} @ ${unrevealed.home}${unrevealed.status === "final" ? "" : " yet"}.`;
  return (
    <>
      No players match
      {search.trim() ? (
        <>
          {" "}
          <b className="font-semibold text-foreground">{search.trim()}</b>
        </>
      ) : null}
      .
    </>
  );
}

export default NoPlayers;
