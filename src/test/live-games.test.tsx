import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  load,
  location,
  renderLive,
  setPlayers,
  setVips,
  stubPhone,
} from "./liveHarness";

// The game strip over hand-built `games[]`: no captured snapshot carries games yet.

/** A UTC time written as that local wall-clock time, so the expected text holds in any zone. */
const local = (day: number, hour: number, minute = 0) =>
  new Date(2026, 9, day, hour, minute).toISOString();

const game = (
  competition_id: number,
  away: string,
  home: string,
  state: string,
  start_time = local(4, 20, 15),
) => ({ competition_id, away, home, state, start_time });

/** The parts of a snapshot these tests change. */
interface Editable {
  snapshot_at: string;
  sports: {
    nfl: {
      games?: ReturnType<typeof game>[];
      contests: { state: string }[];
    };
  };
}

const SLATE = [
  game(1, "NE", "BUF", "final"),
  game(2, "LAC", "KC", "upcoming"),
  game(3, "JAX", "CIN", "live"),
  game(4, "SEA", "SF", "unknown"),
  game(5, "GB", "TB", "live"),
  game(6, "DEN", "LV", "upcoming", local(5, 20, 15)),
];

function slate(games = SLATE): Editable {
  const snapshot = load() as Editable;
  snapshot.snapshot_at = local(4, 14);
  // Fresh data: stale data shows no clock.
  vi.spyOn(Date, "now").mockReturnValue(
    Date.parse(snapshot.snapshot_at) + 60_000,
  );
  snapshot.sports.nfl.contests[0].state = "live";
  setPlayers(snapshot, [
    {
      name: "Burrow",
      team: "CIN",
      game_status: "In Progress",
      time_remaining_minutes: 11,
    },
    { name: "Allen", team: "BUF", game_status: "Final" },
    { name: "Mayfield", team: "TB", game_status: "In Progress" },
  ]);
  setVips(snapshot, [{ key: "v1", name: "sample_vip", players: ["Burrow"] }]);
  snapshot.sports.nfl.games = games;
  return snapshot;
}

const strip = () => screen.getByRole("group", { name: "Games" });
const names = () =>
  within(strip())
    .getAllByRole("button")
    .map((button) => button.getAttribute("aria-label"));
const chip = (name: RegExp) => within(strip()).getByRole("button", { name });
const players = () =>
  within(screen.getByRole("list", { name: "Players" }))
    .getAllByRole("listitem")
    .map((row) => row.textContent);
const tableRows = () =>
  within(screen.getByRole("table", { name: "Players" }))
    .queryAllByRole("row")
    .slice(1)
    .map((row) => row.textContent);
const dimmedBars = () =>
  screen
    .getAllByTestId("strip-slice")
    .filter((bar) => bar.dataset.dimmed)
    .map((bar) => bar.dataset.player);

const ORDERED = [
  "JAX at CIN, live, 11m left",
  "GB at TB, Live",
  "LAC at KC, 8:15 PM",
  "DEN at LV, Mon 8:15 PM",
  "SEA at SF",
  "NE at BUF, Final",
];

describe("Live game strip", () => {
  it("lists live, upcoming, unknown then final games on a phone, divided by status", async () => {
    stubPhone();
    await renderLive(slate());

    expect(names()).toEqual(ORDERED);
    expect(within(strip()).getAllByTestId("game-divider")).toHaveLength(3);
    expect(chip(/JAX at CIN/)).toHaveTextContent("JAX@CIN11m left");
    expect(chip(/SEA at SF/)).toHaveTextContent(/^SEA@SF$/);
    expect(
      within(strip())
        .getAllByTestId("game-dot")
        .map((dot) => dot.dataset.status),
    ).toEqual(["in-progress", "in-progress", "pre-game", "pre-game"]);
  });

  it.each([
    ["are all Final", ["Final", "Final"], "SEA at SF, Final"],
    ["are all playing", ["In-Progress", "In-Progress"], "SEA at SF, Live"],
    ["disagree", ["Final", "In-Progress"], "SEA at SF"],
    ["were called off", ["Postponed", "Postponed"], "SEA at SF"],
  ])(
    "reads an unknown game from its players when they %s",
    async (_, statuses, name) => {
      stubPhone();
      const snapshot = slate();
      setPlayers(snapshot, [
        { name: "Geno", team: "SEA", game_status: statuses[0] },
        { name: "Purdy", team: "SF", game_status: statuses[1] },
      ]);
      await renderLive(snapshot);

      expect(names()).toContain(name);
    },
  );

  it("keeps a known game state whatever its players say", async () => {
    stubPhone();
    const snapshot = slate();
    setPlayers(snapshot, [{ name: "Kelce", team: "KC", game_status: "Final" }]);
    await renderLive(snapshot);

    expect(names()).toContain("LAC at KC, 8:15 PM");
  });

  it("lists the games in the rail from tablets up", async () => {
    await renderLive(slate());

    const rail = screen.getByRole("navigation", { name: "Live views" });
    expect(within(rail).getByRole("group", { name: "Games" })).toBe(strip());
    expect(names()).toEqual(ORDERED);
  });

  it.each([
    ["no games", undefined],
    ["one game", [SLATE[2]]],
  ])("shows no strip with %s, and ignores a game in the link", async (_, g) => {
    const snapshot = slate(g ?? []);
    if (!g) delete snapshot.sports.nfl.games;
    await renderLive(snapshot, "/live/nfl?game=3");

    expect(
      screen.queryByRole("group", { name: "Games" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Games")).not.toBeInTheDocument();
    expect(tableRows()).toHaveLength(3);
  });

  it("filters Players and the ownership panel to a chosen game, and clears", async () => {
    stubPhone();
    await renderLive(slate());

    fireEvent.click(chip(/JAX at CIN/));
    expect(chip(/JAX at CIN/)).toHaveAttribute("aria-pressed", "true");
    expect(players()).toEqual([expect.stringContaining("Burrow")]);
    expect(dimmedBars()).toEqual(["Allen", "Mayfield"]);
    expect(location()).toContain("game=3");

    fireEvent.click(chip(/JAX at CIN/));
    expect(chip(/JAX at CIN/)).toHaveAttribute("aria-pressed", "false");
    expect(players()).toHaveLength(3);
    expect(dimmedBars()).toEqual([]);
  });

  it("opens Players from another view, even on the game already chosen", async () => {
    await renderLive(slate(), "/live/nfl?view=vips&game=3");
    expect(chip(/JAX at CIN/)).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(chip(/JAX at CIN/));

    expect(location()).toBe("/live/nfl?game=3");
    expect(tableRows()).toEqual([expect.stringContaining("Burrow")]);
  });

  it("goes back to every player of a game when another is chosen", async () => {
    stubPhone();
    await renderLive(slate());
    fireEvent.click(
      screen.getByRole("button", {
        name: /on (your|every) VIP$|on some VIPs$/,
      }),
    );

    fireEvent.click(chip(/GB at TB/));

    expect(
      screen.getByRole("button", { name: /on (your|every) VIP$/ }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(players()).toEqual([expect.stringContaining("Mayfield")]);

    fireEvent.click(
      screen.getByRole("button", {
        name: /on (your|every) VIP$|on some VIPs$/,
      }),
    );
    expect(screen.getByText("No players match.")).toBeInTheDocument();
  });

  it.each([
    [/LAC at KC/, "No players revealed for LAC @ KC yet."],
    [/NE at BUF/, null],
    [/SEA at SF/, "No players revealed for SEA @ SF yet."],
  ])("says when a game has nothing revealed (%s)", async (name, message) => {
    await renderLive(slate());

    fireEvent.click(chip(name));

    if (message) expect(screen.getByText(message)).toBeInTheDocument();
    else expect(tableRows()).toEqual([expect.stringContaining("Allen")]);
  });

  it("drops 'yet' for a final game with nothing revealed", async () => {
    stubPhone();
    await renderLive(slate([game(1, "NYG", "PHI", "final"), SLATE[2]]));

    fireEvent.click(chip(/NYG at PHI/));

    expect(
      screen.getByText("No players revealed for NYG @ PHI."),
    ).toBeInTheDocument();
  });

  it("shows no time left when two games share their teams", async () => {
    stubPhone();
    await renderLive(
      slate([
        game(1, "CIN", "JAX", "final", local(4, 13)),
        game(2, "CIN", "JAX", "live", local(4, 16)),
      ]),
    );

    expect(names()).toEqual(["CIN at JAX, Live", "CIN at JAX, Final"]);

    fireEvent.click(chip(/Final/));
    expect(players()).toEqual([expect.stringContaining("Burrow")]);
    expect(chip(/Final/)).toHaveAttribute("aria-pressed", "true");
    expect(chip(/Live/)).toHaveAttribute("aria-pressed", "false");
  });
});
