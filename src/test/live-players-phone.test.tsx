import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { golf, golfWithCut, PATH } from "./liveGolfTestKit";
import {
  load,
  location,
  openPhoneRow,
  renderLive,
  setPlayers,
  setVips,
  stubPhone,
} from "./liveHarness";

// The phone's Players list: rows led by the number sorted by. Controlled pools replace the captured
// one with `setPlayers`, because every captured player is in progress and has every figure.

/** The parts of a snapshot these tests change. */
interface Editable {
  snapshot_at: string;
  sports: Record<
    "golf" | "nfl",
    {
      players: {
        name: string;
        ownership_pct?: number;
        fantasy_points: number;
        value: number;
        live_golf: { position: string };
      }[];
      contests: { state: string }[];
    }
  >;
}

const PRE_GAME = "FSU@MIZZ 07:30PM ET";

function slate(statuses: [string, string, string]): Editable {
  const snapshot = load() as Editable;
  setPlayers(snapshot, [
    {
      name: "Alpha",
      team: "FSU",
      matchup: "at MIZZ",
      game_status: statuses[0],
      ownership_pct: 60,
      fantasy_points: 5,
      value: 1,
      salary: 4000,
      rt_projection: 20,
    },
    {
      name: "Bravo",
      team: "MIZZ",
      matchup: "vs FSU",
      game_status: statuses[1],
      ownership_pct: 30,
      fantasy_points: 10,
      value: 2,
      salary: 8000,
      rt_projection: 10,
    },
    {
      name: "Charlie",
      team: "FSU",
      matchup: "at MIZZ",
      game_status: statuses[2],
      ownership_pct: 0,
      fantasy_points: 0,
      value: 3,
      salary: 6000,
      rt_projection: undefined,
    },
  ]);
  setVips(snapshot, []);
  return snapshot;
}

const live = () => slate(["In-Progress", "Final", "In-Progress"]);

const list = () => screen.getByRole("list", { name: /players/i });
const rows = () => within(list()).getAllByRole("listitem");
const names = () =>
  rows().map((row) => row.querySelector("[data-row-name]")?.textContent);
const row = (name: string) => {
  const found = rows().find(
    (item) => item.querySelector("[data-row-name]")?.textContent === name,
  );
  if (!found) throw new Error(`No row for ${name}`);
  return found;
};
const bar = (name: string, figure: string) =>
  row(name).querySelector<HTMLElement>(`[data-bar="${figure}"]`)?.style.width;
const sortButtons = () =>
  within(screen.getByRole("group", { name: "Sort by" })).getAllByRole("button");
const sortBy = (name: string) =>
  fireEvent.click(
    within(screen.getByRole("group", { name: "Sort by" })).getByRole("button", {
      name: new RegExp(`^${name}`),
    }),
  );
const filters = () =>
  within(screen.getByRole("group", { name: "Filter players" }))
    .getAllByRole("button")
    .map((button) => button.textContent);

describe("phone Players sorts", () => {
  it("leads each row with the number sorted by and sets the bar under it", async () => {
    stubPhone();
    await renderLive(live());

    expect(names()).toEqual(["Alpha", "Bravo", "Charlie"]);
    expect(row("Alpha")).toHaveTextContent("own % 60.0%");
    expect(row("Alpha")).toHaveTextContent("pts 5.0val 1.0");
    expect(bar("Bravo", "own")).toBe("50%");

    sortBy("Points");
    expect(names()).toEqual(["Bravo", "Alpha", "Charlie"]);
    expect(row("Bravo")).toHaveTextContent("pts 10.00");
    expect(row("Bravo")).toHaveTextContent("own % 30.0val 2.0");
    // Points are drawn on the highest projection, with each player's own behind.
    expect(bar("Bravo", "points")).toBe("50%");
    expect(bar("Bravo", "projection")).toBe("50%");
    expect(bar("Charlie", "projection")).toBeUndefined();

    sortBy("Value");
    expect(names()).toEqual(["Charlie", "Bravo", "Alpha"]);
    expect(row("Charlie")).toHaveTextContent("val 3.0");
    expect(row("Charlie")).toHaveTextContent("own % 0.0pts 0.0");

    sortBy("Salary");
    expect(names()).toEqual(["Bravo", "Charlie", "Alpha"]);
    expect(row("Bravo")).toHaveTextContent("salary $8,000");
    expect(bar("Charlie", "salary")).toBe("75%");

    sortBy("A–Z");
    expect(names()).toEqual(["Alpha", "Bravo", "Charlie"]);
    expect(row("Alpha")).toHaveTextContent("own % 60.0%");
  });

  it("reverses when the active sort is pressed again", async () => {
    stubPhone();
    await renderLive(live());

    expect(sortButtons()[0]).toHaveTextContent("Own ↓, descending");
    sortBy("Own");
    expect(sortButtons()[0]).toHaveTextContent("Own ↑, ascending");
    expect(sortButtons()[0]).toHaveAttribute("aria-pressed", "true");
    expect(names()).toEqual(["Charlie", "Bravo", "Alpha"]);
  });
});

describe("phone Players filters and search", () => {
  it("counts each filter", async () => {
    stubPhone();
    await renderLive(live());

    expect(filters()).toEqual(["All 3", "Still to play 2", "On a VIP 0"]);
  });

  it("hides Still to play once everything is final", async () => {
    stubPhone();
    await renderLive(slate(["Final", "Final", "Final"]));

    expect(filters()).toEqual(["All 3", "On a VIP 0"]);
  });

  it("hides Still to play without game status", async () => {
    stubPhone();
    await renderLive(golf(), PATH);

    // The row is there, with its count and search, and no "Still to play" in it.
    expect(screen.getByText(/^\d+ players$/)).toHaveAttribute("role", "status");
    expect(screen.getByRole("button", { name: "Search" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Still to play/ }),
    ).not.toBeInTheDocument();
  });

  it("swaps the filters for a search field that matches names and teams", async () => {
    stubPhone();
    await renderLive(live());

    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    const box = screen.getByRole("searchbox", {
      name: "Search player or team",
    });
    expect(box).toHaveFocus();
    expect(
      screen.queryByRole("group", { name: "Filter players" }),
    ).not.toBeInTheDocument();

    fireEvent.change(box, { target: { value: "mizz" } });
    expect(names()).toEqual(["Bravo"]);

    fireEvent.change(box, { target: { value: "nobody" } });
    expect(screen.getByText(/no players match/i)).toHaveTextContent(
      "No players match nobody.",
    );

    fireEvent.keyDown(box, { key: "Escape" });
    expect(names()).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Search" })).toHaveFocus();
  });
});

describe("phone Players rows", () => {
  it("dims a final player while others play, and none once all are final", async () => {
    stubPhone();
    await renderLive(live());

    expect(row("Bravo")).toHaveAttribute("data-dimmed");
    expect(row("Alpha")).not.toHaveAttribute("data-dimmed");
    expect(openPhoneRow("Bravo").line).toBe("vs FSU, final");
    expect(openPhoneRow("Alpha").line).toBe("at MIZZ");
  });

  it("opens each row on its own, to salary, projection and pace", async () => {
    stubPhone();
    await renderLive(live());

    expect(openPhoneRow("Alpha").facts).toEqual([
      "Salary $4,000",
      "Projection 20.00",
      "Pace per $1k 5.0",
    ]);
    // A final player has no pace left to show; a missing projection is a dash.
    expect(openPhoneRow("Bravo").facts).toEqual(["Salary $8,000"]);
    expect(openPhoneRow("Charlie").facts).toEqual([
      "Salary $6,000",
      "Projection –unavailable",
      "Pace per $1k –unavailable",
    ]);
    for (const name of ["Alpha", "Bravo", "Charlie"]) {
      expect(within(row(name)).getByRole("button")).toHaveAttribute(
        "aria-expanded",
        "true",
      );
    }
    expect(row("Alpha")).toHaveTextContent("On no VIP");
  });

  it("keeps a missing number apart from zero", async () => {
    stubPhone();
    const snapshot = live();
    for (const charlie of snapshot.sports.nfl.players.slice(2)) {
      charlie.ownership_pct = undefined;
      charlie.fantasy_points = 1;
      charlie.value = 0;
    }
    await renderLive(snapshot);

    expect(row("Charlie")).toHaveTextContent("own % –unavailable");
    expect(row("Charlie")).toHaveTextContent("pts 1.0val 0.0");
  });

  it("leaves points and value blank for a player yet to start", async () => {
    stubPhone();
    await renderLive(slate(["In-Progress", PRE_GAME, "In-Progress"]));

    expect(row("Bravo")).toHaveTextContent("own % 30.0%");
    expect(row("Bravo")).not.toHaveTextContent(/pts|val/);
    expect(openPhoneRow("Bravo").line).toBe("vs FSU, 7:30");
  });

  it.each([
    [4, ["VA", "VB", "VC", "VD"], ""],
    [5, ["VA", "VB", "VC"], "+2"],
  ])("draws %i VIPs as one labelled picture", async (count, shown, more) => {
    stubPhone();
    const snapshot = live();
    const vips = ["va", "vb", "vc", "vd", "ve"].slice(0, count);
    setVips(
      snapshot,
      vips.map((name) => ({
        key: name,
        name,
        liveRows: [{ slot: "QB", player_name: "Alpha" }],
      })),
    );
    await renderLive(snapshot);

    const avatars = within(row("Alpha")).getByRole("img", {
      name: `On ${vips.join(", ")}`,
    });
    expect(avatars.textContent).toBe(`${shown.join("")}${more}`);
    expect(
      within(avatars).queryByRole("link", { hidden: true }),
    ).not.toBeInTheDocument();
    expect(openPhoneRow("Alpha").vips).toHaveLength(count);
    fireEvent.click(
      within(row("Alpha")).getByRole("link", {
        name: new RegExp(vips.at(-1) ?? ""),
      }),
    );
    expect(location()).toMatch(/view=vips&vip=v[de]/);
  });
});

describe("phone Players before the start", () => {
  function upcoming() {
    const snapshot = slate([PRE_GAME, PRE_GAME, PRE_GAME]);
    for (const contest of snapshot.sports.nfl.contests) {
      contest.state = "upcoming";
    }
    return snapshot;
  }

  it("lists by salary, with only Salary and A–Z to sort by and no VIP filter", async () => {
    stubPhone();
    await renderLive(upcoming());

    expect(filters()).toEqual(["All 3", "Still to play 3"]);
    expect(sortButtons().map((button) => button.textContent)).toEqual([
      "Salary ↓, descending",
      "A–Z",
    ]);
    expect(names()).toEqual(["Bravo", "Charlie", "Alpha"]);
    expect(row("Bravo")).toHaveTextContent("salary $8,000");
    expect(row("Bravo")).not.toHaveTextContent(/pts|val/);
  });

  it("leaves out the filters and sort row when no one is in the pool", async () => {
    const snapshot = upcoming();
    for (const player of snapshot.sports.nfl.players) {
      Object.assign(player, {
        ownership_pct: 0,
        fantasy_points: 0,
        value: 0,
      });
    }
    stubPhone();
    await renderLive(snapshot);

    expect(screen.getByText("No players in the pool yet.")).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Filter players" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Sort by" })).toBeNull();
  });
});

describe("phone golf notes", () => {
  it("keeps the behind badge beside the filters when there is no cut panel", async () => {
    stubPhone();
    const snapshot = golf() as Editable;
    snapshot.snapshot_at = "2026-10-04T12:15:10Z";
    await renderLive(snapshot, PATH);

    expect(screen.getAllByText("behind 18m")).toHaveLength(1);
  });

  it("leaves the badge to the cut panel when there is one", async () => {
    stubPhone();
    const snapshot = golfWithCut() as Editable;
    snapshot.snapshot_at = "2026-10-04T12:15:10Z";
    await renderLive(snapshot, PATH);

    expect(screen.getAllByText("behind 18m")).toHaveLength(1);
  });

  it("shows leaderboard position in the chip's place and reads WD as withdrawn", async () => {
    stubPhone();
    const snapshot = golf() as Editable;
    for (const player of snapshot.sports.golf.players) {
      if (player.name === "Rory McIlroy") player.live_golf.position = "WD";
    }
    await renderLive(snapshot, PATH);

    expect(row("Rory McIlroy")).toHaveAttribute("data-dimmed");
    expect(row("Rory McIlroy")).toHaveTextContent(/^WDRory McIlroy/);
    expect(openPhoneRow("Rory McIlroy")).toMatchObject({
      line: "Withdrew",
      facts: ["Salary $11,000"],
    });
  });
});
