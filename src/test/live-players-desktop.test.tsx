import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  load,
  playerRow,
  playersTable,
  rail,
  renderLive,
  setPlayers,
  setVips,
  stubPhone,
} from "./liveHarness";

// The desktop Players table by contest state, and where the VIPs lineup puts its sort control.
// Controlled pools replace the captured one, whose players are all in progress.

const PRE_GAME = "FSU@MIZZ 07:30PM ET";

type Slate = { sports: { nfl: { contests: { state: string }[] } } };

function slate(statuses: [string, string], state = "live"): Slate {
  const snapshot = load() as Slate;
  setPlayers(snapshot, [
    {
      name: "Alpha",
      team: "FSU",
      matchup: "at MIZZ",
      game_status: statuses[0],
    },
    { name: "Bravo", team: "MIZ", matchup: "", game_status: statuses[1] },
  ]);
  setVips(snapshot, []);
  snapshot.sports.nfl.contests[0].state = state;
  return snapshot;
}

const header = (name: RegExp) =>
  within(playersTable()).getByRole("columnheader", { name });

describe("desktop Players table", () => {
  it("marks the sorted column, and reverses it on a second press", async () => {
    await renderLive(slate(["In Progress", "Final"]));

    expect(header(/^own/i)).toHaveAttribute("aria-sort", "descending");
    const points = () => within(header(/^points/i)).getByRole("button");
    fireEvent.click(points());
    expect(header(/^points/i)).toHaveAttribute("aria-sort", "descending");
    expect(header(/^own/i)).not.toHaveAttribute("aria-sort");
    fireEvent.click(points());
    expect(header(/^points/i)).toHaveAttribute("aria-sort", "ascending");
  });

  it("counts its filters and names the team where there is no matchup", async () => {
    await renderLive(slate(["In Progress", "Final"]));

    expect(
      within(screen.getByRole("group", { name: /filter players/i }))
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["All 2", "Still to play 1", "On a VIP 0"]);
    expect(
      within(playerRow("Bravo")).getAllByRole("cell")[2],
    ).toHaveTextContent("MIZ, final");

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "miz" },
    });
    expect(within(playersTable()).getAllByRole("row")).toHaveLength(2);
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "nobody" },
    });
    expect(screen.getByText(/no players match/i)).toHaveTextContent(
      "No players match nobody.",
    );
  });

  it("before the start sorts by salary or name only, with no ownership, points or value", async () => {
    await renderLive(slate([PRE_GAME, PRE_GAME], "upcoming"));

    expect(header(/^salary/i)).toHaveAttribute("aria-sort", "descending");
    expect(
      within(playersTable())
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Player", "Salary ↓"]);
    expect(
      within(playerRow("Alpha"))
        .getAllByRole("cell")
        .slice(4, 7)
        .map((cell) => cell.textContent),
    ).toEqual(["", "", ""]);
    expect(
      screen.queryByRole("button", { name: /on a vip/i }),
    ).not.toBeInTheDocument();
    expect(
      within(rail()).getByRole("link", { name: /^players/i }),
    ).toHaveTextContent("2 by salary");
  });

  it("says under Players in the rail how many there are and the order they open in", async () => {
    await renderLive(load());

    expect(
      within(rail()).getByRole("link", { name: /^players/i }),
    ).toHaveTextContent("45 by ownership");
  });
});

describe("desktop Players VIPs column", () => {
  const withVips = async (count: number) => {
    const snapshot = slate(["In Progress", "Final"]);
    setVips(
      snapshot,
      ["VA", "VB", "VC", "VD", "VE"].slice(0, count).map((name) => ({
        key: name,
        name,
        liveRows: [
          { slot: "QB", player_name: "Alpha", game_status: "In Progress" },
        ],
      })),
    );
    await renderLive(snapshot);
    const cell = within(playerRow("Alpha")).getAllByRole("cell").at(-1)!;
    // jsdom applies no container query: these classes say which width shows each.
    const at = (element: Element) =>
      element.matches(".\\@max-\\[620px\\]\\:hidden")
        ? "wide"
        : element.matches(".\\@min-\\[620px\\]\\:hidden")
          ? "narrow"
          : "both";
    return {
      avatars: within(cell)
        .getAllByRole("link")
        .map((link) => [link.getAttribute("aria-label"), at(link)]),
      more: within(cell)
        .queryAllByRole("img")
        .map((more) => [
          more.textContent,
          more.getAttribute("aria-label"),
          more.getAttribute("title"),
          at(more),
        ]),
    };
  };

  it("shows 2 VIPs in full at every width", async () => {
    expect(await withVips(2)).toEqual({
      avatars: [
        ["VA", "both"],
        ["VB", "both"],
      ],
      more: [],
    });
  });

  it("keeps 2 avatars and counts the rest in a narrow table", async () => {
    expect(await withVips(3)).toEqual({
      avatars: [
        ["VA", "both"],
        ["VB", "both"],
        ["VC", "wide"],
      ],
      more: [["+1", "Also on VC", "VC", "narrow"]],
    });
  });

  it("counts every VIP it hides at each width", async () => {
    const { more } = await withVips(5);

    expect(more).toEqual([
      ["+3", "Also on VC, VD, VE", "VC, VD, VE", "narrow"],
      ["+2", "Also on VD, VE", "VD, VE", "wide"],
    ]);
  });
});

describe("VIPs lineup sort control with nothing playing", () => {
  const rows = [
    { slot: "QB", player_name: "Alpha", game_status: "Final" },
    { slot: "RB", player_name: "Bravo", game_status: PRE_GAME },
  ];
  const lineup = () => {
    const snapshot = slate(["Final", PRE_GAME]);
    setVips(snapshot, [{ key: "vip-a", name: "First VIP", liveRows: rows }]);
    return snapshot;
  };
  const controls = (group: RegExp) =>
    within(screen.getByRole("region", { name: group })).queryAllByRole(
      "button",
      { name: /most points first/i },
    );

  // jsdom applies no container query, so both places are in the page; a browser shows one of them.
  it("offers it on Final, the wide column, as well as on Yet to play", async () => {
    await renderLive(lineup(), "/live/nfl?view=vips");

    expect(controls(/^final/i)).toHaveLength(1);
    expect(controls(/^yet to play/i)).toHaveLength(1);
    fireEvent.click(controls(/^final/i)[0]);
    expect(
      screen.getAllByRole("button", { name: /lineup order/i }),
    ).toHaveLength(2);
  });

  it("tops the wide column level with a locked Yet to play", async () => {
    const snapshot = slate(["Final", PRE_GAME]);
    setVips(snapshot, [
      {
        key: "vip-a",
        name: "First VIP",
        liveRows: [rows[0], { slot: "RB", player_name: "LOCKED 🔒" }],
      },
    ]);
    await renderLive(snapshot, "/live/nfl?view=vips");

    // Final comes second in the stack, so its margin there must not follow it into the split.
    const final = screen.getByRole("region", { name: /^final/i }).parentElement;
    expect(final).toHaveClass("mt-5", "md:@min-[680px]:mt-0");
  });

  it("leaves it on the first group while something is playing", async () => {
    const snapshot = slate(["In Progress", PRE_GAME]);
    setVips(snapshot, [
      {
        key: "vip-a",
        name: "First VIP",
        liveRows: [{ ...rows[0], game_status: "In Progress" }, rows[1]],
      },
    ]);
    await renderLive(snapshot, "/live/nfl?view=vips");

    expect(controls(/^playing now/i)).toHaveLength(1);
    expect(controls(/^yet to play/i)).toHaveLength(0);
  });

  it("has nothing to move on a phone's stacked groups", async () => {
    stubPhone();
    await renderLive(lineup(), "/live/nfl?view=vips");

    expect(controls(/^yet to play/i)).toHaveLength(1);
  });
});
