import { screen, within } from "@testing-library/react";
import { load, renderLive, setPlayers, setVips } from "./liveHarness";

// Hand-built lineups for the unboxed rows: the captured slate has no finished, missing or pre-game players.

/** A hand-built pool player and the lineup slot the VIP rosters them in. */
export interface RowSpec {
  slot?: string;
  name?: string;
  locked?: boolean;
  salary?: number | null;
  [field: string]: unknown;
}

/** The parts of a snapshot these tests edit. */
export interface Snapshot {
  sports: Record<
    string,
    {
      players: unknown[];
      contests: { state: string; train_clusters?: unknown[] }[];
    }
  >;
}

/** A fresh copy of the captured snapshot, or of `golden`. */
export function snapshotOf(golden?: unknown): Snapshot {
  return (golden ? structuredClone(golden) : load()) as Snapshot;
}

export const LIVE = {
  slot: "QB",
  name: "Live Guy",
  team: "CIN",
  position: "QB",
  matchup: "at IND",
  game_status: "In Progress",
  time_remaining_minutes: 32,
  fantasy_points: 12.5,
  rt_projection: 20,
  stats_text: "2 TD",
  ownership_pct: 31.5,
  value: 2.5,
};
export const MATE = {
  ...LIVE,
  slot: "RB",
  name: "Mate Guy",
  team: "IND",
  position: "RB",
  matchup: "vs. CIN",
  fantasy_points: 25,
  value: 5,
};
export const FINAL = {
  slot: "WR",
  name: "Final Guy",
  team: "NYG",
  position: "WR",
  matchup: "at PHI",
  game_status: "Final",
  fantasy_points: 30,
  ownership_pct: 55,
  value: 6,
};
export const PRE = {
  slot: "TE",
  name: "Later Guy",
  team: "FSU",
  position: "TE",
  game_status: "FSU@MIZZ 07:30PM ET",
  fantasy_points: 0,
  rt_projection: 18,
  ownership_pct: 12,
  value: 0,
};
export const LOCKED = { locked: true, slot: "FLEX" };

/** Renders the VIPs view (or Trains) of one VIP rostering `rows`, in that order. */
export async function renderLineup(
  rows: RowSpec[],
  {
    sport = "nfl",
    path = `/live/${sport}?view=vips`,
    snapshot = snapshotOf(),
  }: { sport?: string; path?: string; snapshot?: Snapshot } = {},
) {
  const { nfl } = snapshot.sports;
  if (!snapshot.sports[sport] && nfl) {
    snapshot.sports[sport] = structuredClone(nfl);
  }
  const players = rows.filter((row) => !row.locked);
  setPlayers(
    snapshot,
    players.map((row, index) => {
      const { slot: _, ...player } = row;
      return { matchup: undefined, player_key: `test:${index}`, ...player };
    }),
    sport,
  );
  setVips(
    snapshot,
    [
      {
        key: "vip-a",
        name: "First VIP",
        liveRows: rows.map((row) =>
          row.locked
            ? { slot: row.slot, is_locked: true, player_name: "LOCKED 🔒" }
            : {
                slot: row.slot,
                player_name: row.name,
                salary: row.salary === undefined ? 5000 : row.salary,
                player_key: `test:${players.indexOf(row)}`,
              },
        ),
      },
    ],
    sport,
  );
  await renderLive(snapshot, path);
}

/** A group of the lineup, by its heading. */
export function group(name: RegExp) {
  return screen.getByRole("region", { name });
}

/** The row of a player, by name. */
export function rowOf(name: string): HTMLElement {
  const found = screen
    .getAllByRole("listitem")
    .find((item) => within(item).queryByText(name));
  if (!found) throw new Error(`No lineup row for ${name}`);
  return found;
}

/** The names in the lineup, top to bottom. */
export function names(): (string | undefined)[] {
  return Array.from(
    document.querySelectorAll("[data-row-name]"),
    (element) => element.textContent ?? undefined,
  );
}
