import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  load,
  renderLive,
  setPlayers,
  setVips,
  stubPhone,
} from "./liveHarness";
import {
  ALPHA,
  BRAVO,
  CHARLIE,
  DELTA,
  type Editable,
  type Options,
  PRE_GAME,
  type Status,
  WIDTH,
  count,
  dimmed,
  group,
  groups,
  headline,
  marked,
  names,
  panel,
  rows,
  slate,
  slices,
  slider,
  stillToPlay,
  strip,
  tap,
} from "./playerStripKit";

// The phone's Players panel: a strip of every owned player, grouped by how many VIPs have them.

beforeEach(() => stubPhone());

describe("phone Players strip", () => {
  it("rests on the most owned player no VIP has, over one slice per player", async () => {
    await renderLive(slate());

    expect(headline()).toHaveTextContent(
      "Biggest threat, Charlie, 40% owned, 4.0 pts, on no VIP",
    );
    expect(slices().map((slice) => slice.dataset.holding)).toEqual([
      "every",
      "some",
      "none",
      "none",
    ]);
    // Fill is points against the pool's highest scorer.
    expect(slices().map((slice) => slice.dataset.fill)).toEqual([
      "1",
      "0.5",
      "0.4",
      "0",
    ]);
    expect(groups().map((button) => button.textContent)).toEqual([
      "1on every VIP",
      "1on some VIPs",
      "2on no VIP",
    ]);
    expect(panel()).not.toHaveTextContent(/left/);
  });

  it("reads the player under a drag and keeps nothing", async () => {
    await renderLive(slate());
    const at = { pointerType: "touch", pointerId: 1 };

    fireEvent.pointerDown(strip(), { ...at, clientX: 0 });
    expect(headline()).toHaveTextContent("Every VIP has this player");
    fireEvent.pointerMove(strip(), { ...at, clientX: BRAVO * WIDTH });
    expect(headline()).toHaveTextContent(
      "On 1 of 2 VIPs, Bravo, 70% owned, 5.0 pts",
    );
    fireEvent.pointerUp(strip(), { ...at, clientX: BRAVO * WIDTH });

    expect(headline()).toHaveTextContent("Charlie");
    expect(headline()).toHaveAttribute("aria-pressed", "false");
  });

  it("keeps a tapped player, leading the list, until tapped again", async () => {
    await renderLive(slate());

    tap(CHARLIE);
    expect(names()[0]).toBe("Charlie");
    expect(rows()[0]?.dataset.picked).toBe("true");
    expect(marked()).toEqual(["Charlie"]);
    expect(headline()).toHaveTextContent("No VIP has this player");

    fireEvent.click(
      within(screen.getByRole("group", { name: "Sort by" })).getByRole(
        "button",
        { name: /^Points/ },
      ),
    );
    expect(names()).toEqual(["Charlie", "Alpha", "Bravo", "Delta"]);

    tap(CHARLIE);
    expect(names()).toEqual(["Alpha", "Bravo", "Charlie", "Delta"]);
    expect(marked()).toEqual([]);
  });

  it("greys the line under a row no VIP has, on any sort", async () => {
    await renderLive(slate());
    const unheld = () =>
      rows()
        .filter((row) => row.querySelector("[data-unheld]"))
        .map((row) => row.querySelector("[data-row-name]")?.textContent);

    expect(unheld()).toEqual(["Charlie", "Delta"]);
    fireEvent.click(screen.getByRole("button", { name: /^Points/ }));
    expect(unheld()).toEqual(["Charlie", "Delta"]);
  });

  it("filters to a group, rests on its most owned and lets the pick go", async () => {
    await renderLive(slate());
    tap(CHARLIE);

    fireEvent.click(group("on some VIPs"));

    expect(names()).toEqual(["Bravo"]);
    expect(count()).toBe("1 player");
    expect(headline()).toHaveTextContent(
      "Most popular, Bravo, 70% owned, on some VIPs",
    );
    expect(headline()).toHaveAttribute("aria-pressed", "false");
    expect(dimmed()).toEqual(["Alpha", "Charlie", "Delta"]);

    fireEvent.click(group("on some VIPs"));
    expect(count()).toBe("4 players");
  });

  it("clears a filter that would hide the tapped player", async () => {
    await renderLive(
      slate({ statuses: ["Final", "In-Progress", "In-Progress", "Final"] }),
    );
    fireEvent.click(stillToPlay() as HTMLElement);
    fireEvent.click(group("on some VIPs"));

    tap(ALPHA);

    expect(names()).toEqual(["Alpha", "Bravo", "Charlie", "Delta"]);
    expect(group("on some VIPs")).toHaveAttribute("aria-pressed", "false");
    expect(stillToPlay()).toHaveAttribute("aria-pressed", "false");
  });

  it("lets the pick go when the search changes", async () => {
    await renderLive(slate());
    tap(DELTA);

    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "r" },
    });

    expect(headline()).toHaveAttribute("aria-pressed", "false");
    // The search never moves the headline.
    expect(headline()).toHaveTextContent("Charlie");
    expect(count()).toBe("2 players");
  });

  it("rests on a player Still to play has not hidden", async () => {
    await renderLive(
      slate({ statuses: ["In-Progress", "In-Progress", "Final", "Final"] }),
    );
    expect(headline()).toHaveTextContent("Charlie");

    fireEvent.click(stillToPlay() as HTMLElement);

    expect(headline()).toHaveTextContent("Bravo");
    expect(count()).toBe("2 players");
  });

  it("offers Still to play only when it would narrow the list", async () => {
    await renderLive(slate());

    expect(stillToPlay()).toBeNull();
    expect(count()).toBe("4 players");
  });

  it("steps and picks by keyboard, as one slider", async () => {
    await renderLive(slate());
    expect(slider()).toHaveAttribute(
      "aria-valuetext",
      "Biggest threat, Charlie, 40% owned, 4.0 pts, on no VIP",
    );

    // The arrows are the range input's own; jsdom only takes the value they would set.
    fireEvent.change(slider(), { target: { value: "2" } });
    expect(slider()).toHaveValue("2");
    fireEvent.keyDown(slider(), { key: "Enter" });
    expect(names()[0]).toBe("Bravo");
    expect(headline()).toHaveAttribute("aria-pressed", "true");

    fireEvent.keyDown(slider(), { key: "Escape" });
    expect(headline()).toHaveAttribute("aria-pressed", "false");
  });

  it("keeps the player the headline names when it is pressed", async () => {
    await renderLive(slate());

    fireEvent.click(headline());
    expect(names()[0]).toBe("Charlie");

    fireEvent.click(headline());
    expect(names()[0]).toBe("Alpha");
  });

  it("speaks of a finished contest in the past tense", async () => {
    const snapshot = slate({ statuses: ["Final", "Final", "Final", "Final"] });
    snapshot.sports.nfl.contests[0]!.state = "completed";
    await renderLive(snapshot);

    expect(headline()).toHaveTextContent(
      "Biggest miss, Charlie, 40% owned, 4.0 pts, on no VIP",
    );
    tap(ALPHA);
    expect(headline()).toHaveTextContent("Every VIP had this player");
  });

  it("splits a slate of several games into done, playing and to come", async () => {
    const snapshot = slate({
      statuses: ["Final", "In-Progress", PRE_GAME, PRE_GAME],
    });
    snapshot.sports.nfl.games = [
      { competition_id: 1, away: "FSU", home: "MIZZ", state: "live" },
      { competition_id: 2, away: "GB", home: "TB", state: "upcoming" },
    ];
    await renderLive(snapshot);

    expect(within(panel()).getByTestId("strip-games")).toHaveTextContent(
      "41% done32% playing27% to come",
    );
  });

  it("leaves the games bar out when everything is in one state", async () => {
    const snapshot = slate();
    snapshot.sports.nfl.games = [
      { competition_id: 1, away: "FSU", home: "MIZZ", state: "live" },
      { competition_id: 2, away: "GB", home: "TB", state: "live" },
    ];
    await renderLive(snapshot);

    expect(within(panel()).queryByTestId("strip-games")).toBeNull();
  });

  it("repeats no game line or clock in the earlier panel", async () => {
    const snapshot = load() as Editable & {
      sports: { nflshowdown: unknown };
    };
    snapshot.sports.nflshowdown = snapshot.sports.nfl;
    setPlayers(
      snapshot,
      [
        {
          name: "Alpha",
          team: "ATL",
          matchup: "at NO",
          game_status: "In Progress",
          time_remaining_minutes: 21,
        },
      ],
      "nflshowdown",
    );
    setVips(snapshot, [], "nflshowdown");
    await renderLive(snapshot, "/live/nflshowdown");

    expect(panel()).toHaveTextContent("Games under way");
    expect(panel()).not.toHaveTextContent(/left|ATL/);
  });

  it.each([
    ["there are no VIPs", { vips: [] }, false],
    ["the contest has not started", {}, true],
  ])("keeps the earlier panel when %s", async (_, options, upcoming) => {
    const snapshot = slate(options as Options);
    if (upcoming) snapshot.sports.nfl.contests[0]!.state = "upcoming";
    await renderLive(snapshot);

    expect(within(panel()).queryByRole("slider")).toBeNull();
    expect(screen.getByRole("button", { name: /^All/ })).toBeInTheDocument();
  });

  const GAMES = [
    { competition_id: 1, away: "FSU", home: "MIZZ", state: "live" },
    { competition_id: 2, away: "GB", home: "TB", state: "upcoming" },
  ];
  const gameChip = (name: RegExp) =>
    within(screen.getByRole("group", { name: "Games" })).getByRole("button", {
      name,
    });
  const expectNobody = () => {
    expect(headline()).toHaveTextContent(
      "No players match, Clear a filter to see more",
    );
    expect(headline()).toBeDisabled();
    expect(slices()).toHaveLength(4);
    expect(groups().length).toBeGreaterThan(0);
  };

  it("names nobody when Still to play and a group leave nobody", async () => {
    await renderLive(
      slate({ statuses: ["Final", "In-Progress", "In-Progress", "Final"] }),
    );

    fireEvent.click(group("on every VIP"));
    fireEvent.click(stillToPlay() as HTMLElement);

    expectNobody();
    expect(stillToPlay()).toHaveTextContent("Still to play 0");
    fireEvent.click(stillToPlay() as HTMLElement);
    expect(headline()).toHaveTextContent("Alpha");
  });

  it("names nobody for a game with no one in the pool", async () => {
    const snapshot = slate();
    snapshot.sports.nfl.games = GAMES;
    await renderLive(snapshot);

    fireEvent.click(gameChip(/GB at TB/));

    expectNobody();
    expect(dimmed()).toHaveLength(4);
  });

  it("does not take a short vertical swipe for a tap", async () => {
    await renderLive(slate());
    const at = { pointerType: "touch", pointerId: 1, clientX: ALPHA * WIDTH };

    fireEvent.pointerDown(strip(), { ...at, clientY: 0 });
    fireEvent.pointerUp(strip(), { ...at, clientY: 11 });

    expect(headline()).toHaveAttribute("aria-pressed", "false");
  });

  it("follows the group with Still to play and its number", async () => {
    await renderLive(
      slate({ statuses: ["Final", "In-Progress", "In-Progress", "Final"] }),
    );
    expect(stillToPlay()).toHaveTextContent("Still to play 2");

    fireEvent.click(group("on no VIP"));
    expect(stillToPlay()).toHaveTextContent("Still to play 1");

    fireEvent.click(group("on some VIPs"));
    expect(stillToPlay()).toBeNull();
  });

  it("keeps the pick when an empty search is closed", async () => {
    await renderLive(slate());
    tap(DELTA);

    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    fireEvent.click(screen.getByRole("button", { name: "Close search" }));

    expect(headline()).toHaveAttribute("aria-pressed", "true");
  });

  it.each(["pointerUp", "pointerCancel"] as const)(
    "keeps nothing from a drag that ends where it began (%s)",
    async (end) => {
      await renderLive(slate());
      const at = { pointerType: "touch", pointerId: 1 };

      fireEvent.pointerDown(strip(), {
        ...at,
        clientX: ALPHA * WIDTH,
      });
      fireEvent.pointerMove(strip(), { ...at, clientX: DELTA * WIDTH });
      fireEvent.pointerMove(strip(), { ...at, clientX: ALPHA * WIDTH });
      fireEvent[end](strip(), { ...at, clientX: ALPHA * WIDTH });

      expect(headline()).toHaveAttribute("aria-pressed", "false");
      expect(headline()).toHaveTextContent("Charlie");
      expect(marked()).toEqual([]);
    },
  );

  it("clears the chosen game to show a tapped player, and keeps them", async () => {
    const snapshot = slate({ delta: "GB" });
    snapshot.sports.nfl.games = GAMES;
    await renderLive(snapshot);
    fireEvent.click(gameChip(/FSU at MIZZ/));

    tap(DELTA);

    expect(gameChip(/FSU at MIZZ/)).toHaveAttribute("aria-pressed", "false");
    expect(names()[0]).toBe("Delta");
    expect(headline()).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps the pick through a refresh, and lets a player who left go", async () => {
    const snapshot = slate() as Editable & {
      sports: { nfl: { players: Array<Record<string, unknown>> } };
    };
    const client = await renderLive(snapshot);
    tap(DELTA);

    const delta = snapshot.sports.nfl.players.at(-1)!;
    delta.ownership_pct = 25;
    await act(() => client.refetchQueries());
    await waitFor(() => expect(headline()).toHaveTextContent("25% owned"));
    expect(headline()).toHaveAttribute("aria-pressed", "true");
    expect(names()[0]).toBe("Delta");

    snapshot.sports.nfl.players.pop();
    await act(() => client.refetchQueries());
    await waitFor(() => expect(names()).not.toContain("Delta"));
    expect(headline()).toHaveAttribute("aria-pressed", "false");
    expect(headline()).toHaveTextContent("Charlie");
  });

  it("leaves a player without a status out of the three, and says so", async () => {
    const snapshot = slate({
      statuses: ["Final", "In-Progress", PRE_GAME, "" as Status],
    });
    snapshot.sports.nfl.games = GAMES;
    await renderLive(snapshot);

    expect(within(panel()).getByTestId("strip-games")).toHaveTextContent(
      "41% done32% playing18% to come9% no status",
    );
  });

  it("says nobody is owned when only unowned players are left", async () => {
    const snapshot = slate({
      statuses: ["Final", "Final", "In-Progress", "In-Progress"],
    }) as Editable & {
      sports: { nfl: { players: Array<Record<string, unknown>> } };
    };
    for (const player of snapshot.sports.nfl.players.slice(2))
      player.ownership_pct = 0;
    await renderLive(snapshot);

    fireEvent.click(stillToPlay() as HTMLElement);

    expect(names()).toHaveLength(2);
    expect(headline()).toHaveTextContent(
      "Nobody owned, Every player listed is at 0%",
    );
    expect(headline()).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "nobody by this name" },
    });

    expect(headline()).toHaveTextContent("No players match");
  });
});
