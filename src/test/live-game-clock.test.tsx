import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  load,
  renderLive,
  setPlayers,
  setVips,
  stubPhone,
} from "./liveHarness";

// Each game's own clock on the Live route: the ticker, the rail and a Showdown's game line.

const AT = "2026-10-04T18:41:34Z";

const game = (
  id: number,
  away: string,
  home: string,
  clock?: number,
  state = "live",
) => ({
  competition_id: id,
  away,
  home,
  state,
  start_time: AT,
  ...(clock === undefined ? {} : { time_remaining_minutes: clock }),
});

type Game = ReturnType<typeof game>;

interface Options {
  /** How old the snapshot is when it is read. */
  age?: number;
  /** Lineup names of the one VIP; none leaves the contest without a VIP. */
  vip?: string[];
}

/** The parts of a snapshot these tests change. */
interface Editable {
  snapshot_at: string;
  sports: Record<
    string,
    {
      games?: Game[];
      contests: { state: string }[];
      players: Array<Record<string, unknown>>;
    }
  >;
}

/** A live slate whose one player with minutes, on CIN, has 11 left. */
function slate(games: Game[], { age = 60_000, vip }: Options = {}) {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse(AT) + age);
  const snapshot = load() as Editable;
  snapshot.snapshot_at = AT;
  snapshot.sports.nfl!.contests[0]!.state = "live";
  setPlayers(snapshot, [
    {
      name: "Burrow",
      team: "CIN",
      game_status: "In Progress",
      ...(vip ? { time_remaining_minutes: 11 } : {}),
    },
    { name: "Allen", team: "BUF", game_status: "In Progress" },
  ]);
  setVips(
    snapshot,
    vip ? [{ key: "v1", name: "sample_vip", players: vip }] : [],
  );
  snapshot.sports.nfl!.games = games;
  return snapshot;
}

const names = () =>
  within(screen.getByRole("group", { name: "Games" }))
    .getAllByRole("button")
    .map((button) => button.getAttribute("aria-label"));

const SLATE = [game(1, "JAX", "CIN", 14.6), game(2, "NE", "BUF", 0.4)];

describe.each([
  ["ticker", () => stubPhone()],
  ["rail", () => {}],
])("a game's clock in the %s", (_, stub) => {
  it("shows with no VIP in the contest", async () => {
    stub();
    await renderLive(slate(SLATE));

    expect(names()).toEqual([
      "JAX at CIN, live, 14m left",
      "NE at BUF, live, <1m left",
    ]);
  });

  it("comes before the players' minutes, which the rest fall back to", async () => {
    stub();
    await renderLive(
      slate([game(1, "NE", "BUF"), game(2, "JAX", "CIN", 30)], {
        vip: ["Burrow"],
      }),
    );

    expect(names()).toEqual(["NE at BUF, Live", "JAX at CIN, live, 30m left"]);
  });

  it("reads Live at 0, whatever a player says", async () => {
    stub();
    await renderLive(slate([game(1, "JAX", "CIN", 0), SLATE[1]!], { vip: [] }));

    expect(names()[0]).toBe("JAX at CIN, Live");
  });

  it("is dropped on stale data, the players' minutes with it", async () => {
    stub();
    await renderLive(
      slate([SLATE[0]!, game(2, "NE", "BUF", undefined, "final")], {
        age: 3_600_000,
        vip: ["Burrow"],
      }),
    );

    expect(names()).toEqual(["JAX at CIN, Live", "NE at BUF, Final"]);
  });

  it("is ignored unless the game is live", async () => {
    stub();
    await renderLive(
      slate([
        game(1, "JAX", "CIN", 14, "final"),
        game(2, "NE", "BUF", 14, "unknown"),
      ]),
    );

    expect(names()).toEqual(["NE at BUF, Live", "JAX at CIN, Final"]);
  });
});

it.each([
  ["the game's own clock", 30, 60_000, "JAX at CIN, 30m left"],
  ["no clock at 0", 0, 60_000, "JAX at CIN"],
  ["no clock on stale data", 30, 3_600_000, "JAX at CIN"],
])("names a Showdown with %s", async (_, clock, age, line) => {
  const snapshot = slate([game(1, "JAX", "CIN", clock)], {
    age,
    vip: ["Burrow"],
  });
  const showdown = snapshot.sports.nfl!;
  Object.assign(showdown.players[0]!, { team: "JAX", matchup: "at CIN" });
  snapshot.sports.nflshowdown = showdown;
  await renderLive(snapshot, "/live/nflshowdown");

  const panel = screen.getByRole("region", { name: "Ownership" });
  expect(within(panel).getByText(/JAX at CIN/)).toHaveTextContent(
    new RegExp(`^${line}$`),
  );
});
