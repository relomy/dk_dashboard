import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  group,
  names,
  renderLineup,
  rowOf,
  snapshotOf,
  type RowSpec,
} from "./lineupRowKit";
import { renderLive } from "./liveHarness";
import golfGolden from "../../contract/goldens/golf.json";
import showdownGolden from "../../contract/goldens/nba_showdown.json";

// Golf and Showdown Captain rows.

const golfer = (name: string, live: Record<string, unknown> | null) => ({
  slot: "G",
  name,
  position: "G",
  game_status: "Masters Tournament",
  fantasy_points: 81,
  ownership_pct: 22,
  value: 7.4,
  salary: 11000,
  ...(live ? { live_golf: { matched_by: "exact", ...live } } : {}),
});

const ON_COURSE = golfer("On Course", {
  position: "3",
  score_to_par: -8,
  today: -2,
  thru: "14",
  win_pct: 15.3,
  top20_pct: 95.5,
  make_cut_pct: 99.9,
});
const FINISHED = golfer("Finished One", {
  position: "1",
  score_to_par: -11,
  today: -5,
  thru: "F",
});
const WAITING = golfer("Waiting One", {
  position: "T5",
  score_to_par: -6,
  tee_time: "1:45",
});
const WITHDREW = golfer("Withdrew One", { position: "WD" });
const UNSCORED = golfer("Unscored One", null);

describe("golf rows", () => {
  it("shows the producer golden's positions, holes and tee times on a VIP", async () => {
    const snapshot = snapshotOf(golfGolden);
    await renderLive(snapshot, "/live/golf?view=vips");
    expect(rowOf("Rory McIlroy")).toHaveTextContent("thru 14");
    expect(within(rowOf("Rory McIlroy")).getByText("3")).toBeInTheDocument();
    expect(rowOf("Jon Rahm")).toHaveTextContent("tees off 1:45");
    expect(
      within(rowOf("Viktor Hovland")).getByText("Withdrew"),
    ).toBeInTheDocument();
  });

  const rows = [ON_COURSE, FINISHED, WAITING, WITHDREW, UNSCORED];

  it("heads the list with the tournament and who is out", async () => {
    await renderLineup(rows, { sport: "golf" });
    expect(
      within(group(/^masters tournament/i)).getByText(
        "1 on the course, 1 to tee off",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("holes played today")).toBeInTheDocument();
  });

  it.each([
    ["On Course", "3", "−8, today −2, thru 14", 14],
    ["Finished One", "1", "−11, today −5, finished", 18],
    ["Waiting One", "T5", "−6, tees off 1:45", 0],
  ])(
    "shows %s by position, score and holes",
    async (name, place, line, holes) => {
      await renderLineup(rows, { sport: "golf" });
      const row = rowOf(name);
      expect(within(row).getByText(place)).toBeInTheDocument();
      expect(within(row).getByText(line)).toBeInTheDocument();
      expect(row.querySelectorAll("[data-hole]")).toHaveLength(18);
      expect(row.querySelectorAll("[data-hole='played']")).toHaveLength(holes);
      // Value has no pace tier.
      expect(within(row).getByText("7.4")).toHaveClass("text-foreground");
    },
  );

  it("opens a golfer for salary and chances", async () => {
    await renderLineup(rows, { sport: "golf" });
    fireEvent.click(within(rowOf("On Course")).getByRole("button"));
    expect(rowOf("On Course")).toHaveTextContent(
      "Salary$11,000To win15.3%Top 2095.5%Make cut99.9%",
    );
  });

  it("dims a withdrawn golfer and gives no holes", async () => {
    await renderLineup(rows, { sport: "golf" });
    const row = rowOf("Withdrew One");
    expect(within(row).getByText("WD")).toBeInTheDocument();
    expect(within(row).getByText("Withdrew")).toBeInTheDocument();
    expect(row).toHaveAttribute("data-dimmed");
    expect(row.querySelectorAll("[data-hole]")).toHaveLength(0);
  });

  it.each(["Withdrew One", "Unscored One"])(
    "rules %s off without a points bar",
    async (name) => {
      await renderLineup(rows, { sport: "golf" });
      expect(rowOf(name).querySelector("[data-bar]")).toBeNull();
      expect(rowOf(name).querySelector("[data-hole]")).toBeNull();
    },
  );

  it("says a golfer without live scoring has none", async () => {
    await renderLineup(rows, { sport: "golf" });
    const row = rowOf("Unscored One");
    expect(within(row).getByText("No live scoring")).toBeInTheDocument();
    expect(within(row).getByText("unavailable")).toBeInTheDocument();
    expect(row.querySelectorAll("[data-hole]")).toHaveLength(0);
  });

  it("shows the same golf rows on a Train", async () => {
    const snapshot = snapshotOf(golfGolden);
    for (const contest of snapshot.sports.golf?.contests ?? []) {
      contest.train_clusters = [
        {
          cluster_id: "g1",
          user_count: 4,
          rank: 1,
          lineup_signature: "Rory McIlroy|Jon Rahm",
        },
      ];
    }
    await renderLive(snapshot, "/live/golf?view=trains");
    expect(names()).toEqual(expect.arrayContaining(["Rory McIlroy"]));
    expect(rowOf("Rory McIlroy")).toHaveTextContent("thru 14");
    expect(rowOf("Jon Rahm")).toHaveTextContent("tees off 1:45");
  });
});

describe("Showdown rows", () => {
  it("shows the Captain's own price, not the Flex price, in the producer golden", async () => {
    await renderLive(snapshotOf(showdownGolden), "/live/nbashowdown?view=vips");
    const wemby = rowOf("Victor Wembanyama");
    fireEvent.click(within(wemby).getByRole("button"));
    expect(wemby).toHaveTextContent("$16,500");
    expect(wemby).not.toHaveTextContent("$11,000");
  });

  const player = (
    slot: string,
    name: string,
    team: string,
    extra: RowSpec = {},
  ) => ({
    slot,
    name,
    team,
    position: "QB",
    matchup: team === "ATL" ? "at NO" : "vs. ATL",
    game_status: "In Progress",
    time_remaining_minutes: 4,
    fantasy_points: 20,
    rt_projection: 22,
    ownership_pct: 50,
    value: 2,
    ...extra,
  });
  const rows = [
    player("CPT", "Captain Guy", "ATL", { position: "RB", salary: 15000 }),
    player("FLEX", "Flex Guy", "NO", { position: "WR" }),
  ];

  it("shows the game once, each row's team and own position, and the Captain's counted points", async () => {
    await renderLineup(rows, { sport: "nflshowdown" });
    expect(
      within(group(/^playing now/i)).getByText("ATL at NO, 4m left"),
    ).toBeInTheDocument();

    const captain = within(rowOf("Captain Guy"));
    expect(captain.getByText("CPT")).toHaveClass("cpt-rainbow");
    expect(captain.getByText("×1.5")).toBeInTheDocument();
    expect(captain.getByText("ATL")).toBeInTheDocument();
    expect(captain.getByText("30.00")).toBeInTheDocument();

    const flex = within(rowOf("Flex Guy"));
    expect(flex.getByText("WR")).toBeInTheDocument();
    expect(flex.queryByText("FLEX")).toBeNull();
    expect(flex.getByText("NO")).toBeInTheDocument();
    expect(flex.getByText("20.00")).toBeInTheDocument();
  });

  it.each([
    ["In Progress", "text-foreground"],
    ["Final", "text-value-poor"],
  ])(
    "colours the Captain's Per $1k like the row when the game is %s",
    async (status, tone) => {
      await renderLineup(
        rows.map((row) => ({ ...row, game_status: status })),
        { sport: "nflshowdown" },
      );
      const captain = within(rowOf("Captain Guy"));
      fireEvent.click(captain.getByRole("button"));
      const [inRow, inDetail] = captain.getAllByText("2.0");
      expect(inRow).toHaveClass(tone);
      expect(inDetail).toHaveClass(tone);
    },
  );

  it("opens the Captain for the points before the multiplier and shows no projection", async () => {
    await renderLineup(rows, { sport: "nflshowdown" });
    fireEvent.click(within(rowOf("Captain Guy")).getByRole("button"));
    expect(rowOf("Captain Guy")).toHaveTextContent(
      "Salary$15,000Before ×1.520.00Per $1k2.0",
    );
    expect(rowOf("Captain Guy")).not.toHaveTextContent("Projection");
  });
});
