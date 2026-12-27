import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { golf, golfWithCut, PATH } from "./liveGolfTestKit";
import { renderLive, stubPhone, type Json } from "./liveHarness";

// The cut panel leading golf Players, over the golden with a cut in play: its `live_cut` is E 12.15%,
// +1 54.82%, +2 28.01% and +3 5.02%.

const panel = () => screen.getByRole("region", { name: "Projected cut" });
const queryPanel = () =>
  screen.queryByRole("region", { name: "Projected cut" });
const text = (testId: string) =>
  within(panel()).getByTestId(testId).textContent;
const chart = () => within(panel()).getByRole("img");

/** Each column's chance, by its score, for the columns that have one. */
const chances = () =>
  within(chart())
    .getAllByTestId("cut-column")
    .flatMap((column) => {
      const chance = within(column).queryByTestId("cut-chance");
      return chance ? [[column.dataset.score, chance.textContent]] : [];
    });

/** The golfers on each score that has any. */
const piles = () =>
  Object.fromEntries(
    within(chart())
      .getAllByTestId("cut-column")
      .flatMap((column) => {
        const dots = within(column).queryAllByTestId("cut-dot");
        return dots.length
          ? [[column.dataset.score, dots.map((dot) => dot.dataset.player)]]
          : [];
      }),
  );

const dimmed = () =>
  within(chart())
    .getAllByTestId("cut-dot")
    .filter((dot) => dot.dataset.dimmed === "true")
    .map((dot) => dot.dataset.player);

function withDistribution(distribution: Json[]) {
  const snapshot = golfWithCut();
  snapshot.sports.golf.live_cut.distribution = distribution;
  return snapshot;
}

/** The golden with one golfer's Live golf changed. */
function withGolfer(name: string, liveGolf: Json) {
  const snapshot = golfWithCut();
  const player = snapshot.sports.golf.players.find(
    (entry: Json) => entry.name === name,
  );
  Object.assign(player.live_golf, liveGolf);
  return snapshot;
}

describe("cut panel", () => {
  it("headlines the most likely cut score with its chance and the golfers inside it", async () => {
    await renderLive(golfWithCut(), PATH);

    expect(text("cut-headline")).toBe("+1");
    expect(text("cut-likelihood")).toBe("55%");
    expect(text("cut-count")).toBe("7 of 8 owned golfers inside it");
  });

  it("replaces the ownership panel", async () => {
    await renderLive(golfWithCut(), PATH);

    expect(screen.queryByRole("region", { name: "Ownership" })).toBeNull();
  });

  it("gives every score of the Cut distribution a shaded column and its chance", async () => {
    await renderLive(golfWithCut(), PATH);

    expect(chances()).toEqual([
      ["0", "12"],
      ["1", "55"],
      ["2", "28"],
      ["3", "5"],
    ]);
    expect(within(chart()).getAllByTestId("cut-shade")).toHaveLength(4);
  });

  it("puts one dot per owned golfer with a score on their score", async () => {
    await renderLive(golfWithCut(), PATH);

    expect(Object.values(piles()).flat()).toHaveLength(8);
    expect(piles()["0"]).toHaveLength(1);
    expect(piles()["3"]).toHaveLength(1);
    expect(Object.values(piles()).flat()).not.toContain("Sahith Theegala");
    // Withdrawn in the golden itself, with no score.
    expect(Object.values(piles()).flat()).not.toContain("Viktor Hovland");
  });

  it("leaves a withdrawn golfer out of the dots and the count", async () => {
    await renderLive(withGolfer("Rory McIlroy", { position: "WD" }), PATH);

    expect(Object.values(piles()).flat()).not.toContain("Rory McIlroy");
    expect(text("cut-count")).toBe("6 of 7 owned golfers inside it");
    expect(chart()).toHaveAccessibleName(/2 withdrawn golfers left out\./);
  });

  it("describes the picture, with the exact chances", async () => {
    await renderLive(golfWithCut(), PATH);

    expect(chart()).toHaveAccessibleName(
      /^Chance of the cut by score: E 12\.15%, \+1 54\.82%, \+2 28\.01%, \+3 5\.02%\. Owned golfers by score: .* 7 of 8 inside \+1\. 1 withdrawn golfer left out\.$/,
    );
  });

  it("takes the lower score when two are equally likely, however they are listed", async () => {
    await renderLive(
      withDistribution([
        { score_to_par: 2, pct: 45 },
        { score_to_par: 1, pct: 45 },
        { score_to_par: 3, pct: 10 },
      ]),
      PATH,
    );

    expect(text("cut-headline")).toBe("+1");
  });

  it.each([
    ["a filter", () => screen.getByRole("button", { name: /^On a VIP/ })],
    ["a search", null],
  ])("dims the dots %s does not match", async (_, filter) => {
    await renderLive(golfWithCut(), PATH);
    expect(dimmed()).toEqual([]);

    if (filter) fireEvent.click(filter());
    else
      fireEvent.change(
        screen.getByRole("searchbox", { name: "Search player or team" }),
        { target: { value: "McIlroy" } },
      );

    expect(dimmed().length).toBeGreaterThan(0);
    expect(dimmed().length).toBeLessThan(8);
    expect(dimmed()).not.toContain("Rory McIlroy");
  });

  it("shows on a phone too", async () => {
    stubPhone();
    await renderLive(golfWithCut(), PATH);

    expect(text("cut-headline")).toBe("+1");
  });

  it("gives way to the Most owned panel without a Cut distribution", async () => {
    await renderLive(golf(), PATH);

    expect(queryPanel()).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Ownership" })).toHaveTextContent(
      /^Most owned/,
    );
  });
});

describe("cut panel behind badge", () => {
  const badge = () => within(panel()).queryByText(/^behind \d+m$/);

  /** The golden taken at `snapshotAt`; its DataGolf update time is 11:56:30Z. */
  function takenAt(snapshotAt: string) {
    const snapshot = golfWithCut();
    snapshot.snapshot_at = snapshotAt;
    return snapshot;
  }

  it("shows nothing when DataGolf lags the snapshot by under 15 minutes", async () => {
    await renderLive(takenAt("2026-10-04T12:11:29Z"), PATH);

    expect(badge()).not.toBeInTheDocument();
  });

  it("shows the lag once DataGolf lags the snapshot by 15 minutes, once on the page", async () => {
    await renderLive(takenAt("2026-10-04T12:11:30Z"), PATH);

    expect(badge()).toHaveTextContent("behind 15m");
    expect(screen.getAllByText("behind 15m")).toHaveLength(1);
  });
});

describe("cut panel behind badge in hours", () => {
  /**
   * The cut golden with every DataGolf update time 12 hours before the golden's own, and the `thru` of
   * every matched golfer as `thru(index)` says.
   */
  function twelveHoursBehind(thru: (index: number) => string) {
    const snapshot = golfWithCut();
    const sport = snapshot.sports.golf;
    const asOf = new Date(
      Date.parse(sport.live_cut.as_of) - 12 * 60 * 60_000,
    ).toISOString();
    sport.live_cut.as_of = asOf;
    sport.players
      .filter((player: Json) => player.live_golf)
      .forEach((player: Json, index: number) => {
        player.live_golf.as_of = asOf;
        player.live_golf.thru = thru(index);
      });
    return snapshot;
  }

  it("shows hours on the panel, and not again over the table, while a golfer is mid-round", async () => {
    await renderLive(
      twelveHoursBehind((index) => (index === 0 ? "9" : "F")),
      PATH,
    );

    expect(screen.getAllByText("behind 12h")).toHaveLength(1);
  });

  it("shows no badge on either when every golfer has finished", async () => {
    await renderLive(
      twelveHoursBehind(() => "F"),
      PATH,
    );

    expect(screen.queryByText(/^behind /)).not.toBeInTheDocument();
  });
});
