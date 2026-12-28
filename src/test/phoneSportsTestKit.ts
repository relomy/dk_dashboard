// Hand-built sports with `games[]`, which no captured snapshot the app tests load carries.

export const SNAPSHOT_AT = "2026-10-03T20:48:31Z";

export interface Player {
  name: string;
  team: string;
  game_status?: string;
  time_remaining_minutes?: number;
}

export interface Game {
  competition_id: number;
  away: string;
  home: string;
  state: string;
  start_time: string;
}

export const game = (
  competition_id: number,
  away: string,
  home: string,
  state: string,
): Game => ({ competition_id, away, home, state, start_time: SNAPSHOT_AT });

export function sport({
  state = "live",
  games,
  players = [],
}: {
  state?: string;
  games?: Game[];
  players?: Player[];
} = {}) {
  return {
    draftkings_sport: "NFL",
    status: "ok",
    updated_at: SNAPSHOT_AT,
    games,
    players,
    primary_contest: { contest_id: "1", contest_key: "nfl:1" },
    contests: [
      {
        contest_id: "1",
        contest_key: "nfl:1",
        name: "Test contest",
        state,
        start_time: SNAPSHOT_AT,
        completed_at: state === "completed" ? SNAPSHOT_AT : undefined,
        live_metrics: { cash_line: { points_cutoff: 100 } },
        standings: [],
        vip_lineups: ["a", "b"].map((name) => ({
          entry_key: name,
          display_name: `sample_${name}`,
        })),
        metrics: {
          distance_to_cash: {
            per_vip: [
              { entry_key: "a", points_delta: 5 },
              { entry_key: "b", points_delta: -5 },
            ],
          },
        },
      },
    ],
  };
}

/** A live Showdown a quarter played, a live NBA slate and a finished NFL one. */
export function phoneSnapshot() {
  const sports: Record<string, ReturnType<typeof sport>> = {
    nfl: sport({ state: "completed" }),
    nflshowdown: sport({
      games: [game(1, "JAX", "DAL", "live")],
      players: [
        {
          name: "Prescott",
          team: "DAL",
          game_status: "In-Progress",
          time_remaining_minutes: 45,
        },
      ],
    }),
    nba: sport({
      games: [game(2, "IND", "DEN", "live"), game(3, "ATL", "SAS", "final")],
    }),
  };
  return {
    schema_version: 3,
    snapshot_at: SNAPSHOT_AT,
    generated_at: SNAPSHOT_AT,
    sports,
  };
}
