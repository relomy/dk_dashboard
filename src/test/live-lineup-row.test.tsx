import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  FINAL,
  group,
  LIVE,
  LOCKED,
  MATE,
  names,
  PRE,
  renderLineup,
  rowOf,
  snapshotOf,
} from "./lineupRowKit";

// The unboxed two-line rows on the VIPs and Trains views.

const sortButton = () =>
  screen.getByRole("button", { name: /most points first|lineup order/i });

describe("a lineup row", () => {
  it("shows the chip, name, points, stat line, ownership and value", async () => {
    await renderLineup([LIVE]);
    const row = within(rowOf("Live Guy"));
    expect(row.getByText("QB")).toBeInTheDocument();
    expect(row.getByText("12.50")).toBeInTheDocument();
    expect(row.getByText("2 TD")).toBeInTheDocument();
    expect(row.getByText("31.5")).toBeInTheDocument();
    expect(row.getByText("2.5")).toBeInTheDocument();
  });

  it("colours a live player's value by pace, not by the value so far", async () => {
    await renderLineup([LIVE]);
    // 2.5 so far is a poor tier; 20 projected on $5,000 is 4.0, a mid tier.
    expect(within(rowOf("Live Guy")).getByText("2.5")).toHaveClass(
      "text-value-mid",
    );
  });

  it("grows the points with the score, up to the sport's cap", async () => {
    await renderLineup([
      { ...LIVE, fantasy_points: 0 },
      { ...MATE, fantasy_points: 40 },
    ]);
    expect(within(rowOf("Live Guy")).getByText("0.00")).toHaveStyle({
      fontSize: "17px",
      fontWeight: "520",
    });
    expect(within(rowOf("Mate Guy")).getByText("40.00")).toHaveStyle({
      fontSize: "28px",
      fontWeight: "700",
    });
  });

  it("opens for salary, projection and pace, each row on its own", async () => {
    await renderLineup([LIVE, MATE]);
    const live = within(rowOf("Live Guy")).getByRole("button");
    const mate = within(rowOf("Mate Guy")).getByRole("button");
    expect(live).toHaveAttribute("aria-expanded", "false");
    const detail = document.getElementById(
      live.getAttribute("aria-controls") ?? "",
    );
    expect(detail).not.toBeVisible();

    fireEvent.click(live);
    fireEvent.click(mate);
    expect(detail).toBeVisible();
    expect(detail).toHaveTextContent(
      "Salary$5,000Projection20.00Pace per $1k4.0",
    );
    expect(live).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(mate);
    expect(live).toHaveAttribute("aria-expanded", "true");
    expect(mate).toHaveAttribute("aria-expanded", "false");
    expect(within(rowOf("Mate Guy")).getByText("Salary")).not.toBeVisible();
  });

  it("opens a finished player for salary and value per $1k", async () => {
    await renderLineup([FINAL]);
    fireEvent.click(within(rowOf("Final Guy")).getByRole("button"));
    expect(rowOf("Final Guy")).toHaveTextContent("Salary$5,000Per $1k6.0");
    expect(rowOf("Final Guy")).not.toHaveTextContent("Projection");
  });
});

describe("sort order", () => {
  const rows = [LIVE, { ...MATE, fantasy_points: 25 }];

  it("is most points first by default, and lineup order restores the slots", async () => {
    await renderLineup(rows);
    expect(sortButton()).toHaveTextContent("Most points first");
    expect(names()).toEqual(["Mate Guy", "Live Guy"]);

    fireEvent.click(sortButton());
    expect(sortButton()).toHaveTextContent("Lineup order");
    expect(names()).toEqual(["Live Guy", "Mate Guy"]);
  });

  it.each([
    [false, 1],
    [true, 0],
  ])(
    "glides rows to their new places unless reduced motion is %s",
    async (reduced, calls) => {
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: reduced && query.includes("reduced-motion"),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
      const animate = vi.fn();
      HTMLElement.prototype.animate = animate;
      // jsdom has no layout: a row's top is its place in the list.
      vi.spyOn(
        HTMLElement.prototype,
        "getBoundingClientRect",
      ).mockImplementation(function (this: HTMLElement) {
        const index = Array.from(this.parentElement?.children ?? []).indexOf(
          this,
        );
        return { top: index * 68 } as DOMRect;
      });
      await renderLineup(rows);
      animate.mockClear();

      fireEvent.click(sortButton());
      expect(animate).toHaveBeenCalledTimes(calls * 2);
      Reflect.deleteProperty(HTMLElement.prototype, "animate");
    },
  );
});

describe("group header", () => {
  it("carries the game and clock once when every player shares a game", async () => {
    await renderLineup([LIVE, MATE]);
    const playing = group(/^playing now/i);
    expect(
      within(playing).getByText("CIN at IND, 32m left"),
    ).toBeInTheDocument();
    expect(rowOf("Live Guy")).not.toHaveTextContent("IND");
    expect(rowOf("Live Guy")).not.toHaveTextContent("32m");
  });

  it("counts the players and leaves the game on each row when games differ", async () => {
    await renderLineup([
      LIVE,
      { ...MATE, team: "NYJ", matchup: "at BUF", time_remaining_minutes: 5 },
    ]);
    expect(
      within(group(/^playing now/i)).getByText("2 players"),
    ).toBeInTheDocument();
    expect(rowOf("Live Guy")).toHaveTextContent("at IND, 32m");
    expect(rowOf("Mate Guy")).toHaveTextContent("at BUF, 5m");
  });

  it("names finished players' group Final and does not dim them", async () => {
    await renderLineup([LIVE, FINAL]);
    expect(
      within(group(/^final/i)).getByText("NYG at PHI"),
    ).toBeInTheDocument();
    expect(rowOf("Final Guy")).not.toHaveAttribute("data-dimmed");
  });

  it("says how many slots are still hidden", async () => {
    await renderLineup([LIVE, PRE, LOCKED]);
    expect(
      within(group(/^yet to play/i)).getByText("1 of 2 still hidden"),
    ).toBeInTheDocument();
  });

  it("puts revealed players before locked slots, except in lineup order", async () => {
    await renderLineup([LOCKED, PRE]);
    expect(names()).toEqual(["Later Guy", "Locked"]);
    fireEvent.click(sortButton());
    expect(names()).toEqual(["Locked", "Later Guy"]);
  });

  it("spaces a group from the rows above it, unless the legend already does", async () => {
    await renderLineup([LIVE, PRE, FINAL]);
    expect(group(/^playing now/i).parentElement).not.toHaveClass("mt-5");
    expect(group(/^yet to play/i).parentElement).toHaveClass("mt-5");
    expect(group(/^final/i).parentElement).toHaveClass("mt-5");
  });

  it("adds no space after the legend", async () => {
    await renderLineup([LIVE, LOCKED]);
    expect(group(/^yet to play/i).parentElement).not.toHaveClass("mt-5");
  });

  it("lets a long grey line wrap rather than cutting it", async () => {
    await renderLineup([LIVE, MATE]);
    expect(screen.getByText("CIN at IND, 32m left")).not.toHaveClass(
      "truncate",
    );
  });
});

// jsdom evaluates no breakpoints, so the two forms and their classes are asserted.
describe("the matchup at 360px", () => {
  const apart = { ...MATE, team: "NYJ" };

  it("renders an away matchup in both forms, each on its own breakpoint", async () => {
    await renderLineup([{ ...LIVE, time_remaining_minutes: null }, apart]);
    const row = within(rowOf("Live Guy"));
    expect(row.getByText("at IND")).toHaveClass("max-[379px]:hidden");
    expect(row.getByText("@IND")).toHaveClass("min-[380px]:hidden");
  });

  it.each([
    ["vs. CIN", "vs CIN"],
    ["MIL@OKC", "MIL@OKC"],
  ])("renders %s, which does not shorten, once", async (matchup, text) => {
    await renderLineup([
      { ...LIVE, matchup, time_remaining_minutes: null },
      apart,
    ]);
    const matches = within(rowOf("Live Guy")).getAllByText(text);
    expect(matches).toHaveLength(1);
    expect(matches[0]).not.toHaveClass("max-[379px]:hidden");
  });

  it("shows the clock alone when the feed sends no matchup", async () => {
    await renderLineup([
      { ...LIVE, team: null, matchup: null },
      { ...apart, matchup: null },
    ]);
    expect(within(rowOf("Live Guy")).getByText("32m")).toBeInTheDocument();
  });
});

describe("states that must not look alike", () => {
  it("shows a locked slot with a dashed chip, a lock and the word Locked", async () => {
    await renderLineup([LIVE, LOCKED]);
    const row = rowOf("Locked");
    expect(within(row).getByText("FLEX")).toHaveClass("border-dashed");
    expect(row.querySelector("svg")).not.toBeNull();
    expect(row).not.toHaveTextContent(/–|0\.0|🔒/);
    expect(within(row).queryByRole("button")).toBeNull();
    expect(
      within(group(/^yet to play/i)).getByText("revealed at kickoff"),
    ).toBeInTheDocument();
  });

  it("shows a real zero as 0.00 with No stats yet", async () => {
    await renderLineup([
      {
        ...LIVE,
        fantasy_points: 0,
        ownership_pct: 0,
        value: 0,
        stats_text: "",
      },
    ]);
    const row = within(rowOf("Live Guy"));
    expect(row.getByText("0.00")).toBeInTheDocument();
    expect(row.getByText("No stats yet")).toBeInTheDocument();
    expect(
      row.getByText("0.0", { selector: "[data-own] *" }),
    ).toBeInTheDocument();
    expect(row.queryByText("unavailable")).toBeNull();
  });

  it("shows missing figures as dashes read as unavailable", async () => {
    await renderLineup([
      {
        ...LIVE,
        fantasy_points: null,
        ownership_pct: null,
        value: null,
        stats_text: null,
      },
    ]);
    const row = rowOf("Live Guy");
    expect(within(row).getByText("No score in the feed")).toBeInTheDocument();
    // Points, ownership and value.
    expect(within(row).getAllByText("unavailable")).toHaveLength(3);
    expect(row.querySelector("[data-own='missing']")).not.toBeNull();
  });

  it("does not promise a finished player more stats", async () => {
    await renderLineup([{ ...FINAL, fantasy_points: 0, stats_text: "" }]);
    expect(
      within(rowOf("Final Guy")).getByText("No stats"),
    ).toBeInTheDocument();
  });

  it("names ownership and value for a screen reader", async () => {
    await renderLineup([LIVE]);
    expect(within(rowOf("Live Guy")).getByRole("button")).toHaveAccessibleName(
      /own % ?31\.5 ?value ?2\.5/,
    );
  });

  it("says each missing figure is unavailable once, and names no blank value", async () => {
    await renderLineup([{ ...LIVE, ownership_pct: null, value: null }, PRE]);
    expect(within(rowOf("Live Guy")).getByRole("button")).toHaveAccessibleName(
      /own % ?unavailable ?value ?unavailable$/,
    );
    expect(
      within(rowOf("Later Guy")).getByRole("button"),
    ).not.toHaveAccessibleName(/value/);
  });

  it("says stats are missing when there is a score", async () => {
    await renderLineup([{ ...LIVE, stats_text: null }]);
    expect(
      within(rowOf("Live Guy")).getByText("Stats not in the feed"),
    ).toBeInTheDocument();
  });

  it("shows a revealed player who has not started with matchup and start time, points and value blank", async () => {
    await renderLineup([LIVE, PRE, LOCKED]);
    const row = rowOf("Later Guy");
    expect(within(row).getByText("at MIZZ, 7:30 PM ET")).toBeInTheDocument();
    expect(within(row).getByText("12.0")).toBeInTheDocument();
    expect(row).not.toHaveTextContent("0.00");
    expect(within(row).queryByText("unavailable")).toBeNull();
  });

  it("writes vs without a period before the start too", async () => {
    await renderLineup([{ ...PRE, team: "MIZZ" }, LOCKED]);
    expect(
      within(rowOf("Later Guy")).getByText("vs FSU, 7:30 PM ET"),
    ).toBeInTheDocument();
  });

  it("shows one line of dashed slots before the contest starts", async () => {
    const snapshot = snapshotOf();
    for (const contest of snapshot.sports.nfl?.contests ?? []) {
      contest.state = "upcoming";
    }
    await renderLineup([{ ...LOCKED, slot: "QB" }, LOCKED], { snapshot });
    const lineup = group(/^lineup/i);
    expect(
      within(lineup).getByText("revealed as each game starts"),
    ).toBeInTheDocument();
    expect(
      within(lineup)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["QB, locked", "FLEX, locked"]);
  });

  it("names the VIP who has no lineup", async () => {
    await renderLineup([]);
    expect(screen.getByText("No lineup for First VIP")).toBeInTheDocument();
  });
});

describe("Trains", () => {
  it("renders the same rows as the VIPs view", async () => {
    const snapshot = snapshotOf();
    for (const contest of snapshot.sports.nfl?.contests ?? []) {
      contest.train_clusters = [
        {
          cluster_id: "t1",
          user_count: 3,
          rank: 1,
          lineup_signature: "Live Guy|Mate Guy|Ghost Guy|LOCKED 🔒",
        },
      ];
    }
    await renderLineup([LIVE, MATE], {
      snapshot,
      path: "/live/nfl?view=trains",
    });
    expect(names()).toEqual(["Mate Guy", "Live Guy", "Ghost Guy", "Locked"]);
    fireEvent.click(within(rowOf("Live Guy")).getByRole("button"));
    expect(rowOf("Live Guy")).toHaveTextContent("Projection20.00");
    expect(rowOf("Ghost Guy")).toHaveTextContent("No score in the feed");
  });
});
