import { describe, expect, it } from "vitest";
import type { VipLineupRow } from "../generated/snapshot";
import type { Player } from "../types";
import { buildLineupPlayers, type PoolIndex } from "../livePlayers";

function clockOf(pooled: Partial<Player>): string | null {
  const player: Player = {
    name: "Ann",
    team: "AAA",
    salary: 5000,
    player_key: "k",
    ...pooled,
  };
  const pool: PoolIndex = {
    byName: new Map(),
    byKey: new Map([["k", player]]),
  };
  const lineup: VipLineupRow = {
    players_live: [{ slot: "G", player_name: "Ann", player_key: "k" }],
  };
  return buildLineupPlayers(lineup, pool)[0].clock;
}

describe("lineup player clock", () => {
  it("shows Final for a final game that reports 0 minutes", () => {
    expect(clockOf({ game_status: "Final", time_remaining_minutes: 0 })).toBe(
      "Final",
    );
  });

  it("shows Final for a final game with no minutes", () => {
    expect(
      clockOf({ game_status: "Final", time_remaining_minutes: undefined }),
    ).toBe("Final");
  });

  it.each(["FINAL", "final", " Final "])(
    "shows Final for a final game the feed reports as %j",
    (status) => {
      expect(clockOf({ game_status: status })).toBe("Final");
    },
  );

  it.each(["Postponed", "Cancelled"])("keeps %s as its own text", (status) => {
    expect(clockOf({ game_status: status })).toBe(status);
  });

  it("shows remaining minutes for an in-progress game", () => {
    expect(
      clockOf({
        game_status: "InProgress",
        time_remaining_minutes: 12,
      }),
    ).toBe("12m");
  });

  it.each([
    [19.22, "19m"],
    [19.99, "19m"],
    [19, "19m"],
    [1, "1m"],
    [0.4, "<1m"],
    [0.01, "<1m"],
    [0, "<1m"],
  ])("shows %s minutes left as %s while the game is on", (minutes, clock) => {
    expect(
      clockOf({ game_status: "InProgress", time_remaining_minutes: minutes }),
    ).toBe(clock);
  });
});

describe("lineup player clock reads", () => {
  it("reads time_remaining_minutes even when the game is final", () => {
    let minutesRead = false;
    const player: Player = {
      name: "Ann",
      team: "AAA",
      salary: 5000,
      player_key: "k",
      game_status: "Final",
      get time_remaining_minutes() {
        minutesRead = true;
        return 0;
      },
    };
    const pool: PoolIndex = {
      byName: new Map(),
      byKey: new Map([["k", player]]),
    };
    const lineup: VipLineupRow = {
      players_live: [{ slot: "G", player_name: "Ann", player_key: "k" }],
    };
    expect(buildLineupPlayers(lineup, pool)[0].clock).toBe("Final");
    expect(minutesRead).toBe(true);
  });
});
