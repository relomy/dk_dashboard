import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { golf, golfWithCut, PATH } from "./liveGolfTestKit";
import { renderLive, stubPhone, type Json } from "./liveHarness";

// The Projected cut card in the golf Players view, over the golden with a cut in play: its `live_cut`
// is E 12.15%, +1 54.82%, +2 28.01% and +3 5.02%.

const card = () => screen.getByRole("region", { name: "Projected cut" });
const queryCard = () => screen.queryByRole("region", { name: "Projected cut" });
const headline = () =>
  within(card()).getByRole("group", { name: "Most likely" });

/** The distribution's bars as their text, in page order. */
function bars() {
  return within(within(card()).getByRole("list", { name: "Cut distribution" }))
    .getAllByRole("listitem")
    .map((bar) => bar.textContent);
}

/** The bars marked as the most likely score. */
function highlighted() {
  return within(card())
    .getAllByRole("listitem")
    .filter((bar) => bar.getAttribute("aria-current") === "true")
    .map((bar) => bar.textContent);
}

function withDistribution(distribution: Json[]) {
  const snapshot = golfWithCut();
  snapshot.sports.golf.live_cut.distribution = distribution;
  return snapshot;
}

describe("Projected cut card", () => {
  it("headlines the most likely cut score with its chance", async () => {
    await renderLive(golfWithCut(), PATH);

    expect(headline()).toHaveTextContent(/^Most likely\+154.82% chance$/);
  });

  it("shows a bar for every score in score order, the most likely one highlighted", async () => {
    await renderLive(golfWithCut(), PATH);

    expect(bars()).toEqual(["E12.15%", "+154.82%", "+228.01%", "+35.02%"]);
    expect(highlighted()).toEqual(["+154.82%"]);
  });

  it("orders the bars by score however the feed lists them", async () => {
    await renderLive(
      withDistribution([
        { score_to_par: 1, pct: 60 },
        { score_to_par: -2, pct: 10 },
        { score_to_par: 0, pct: 30 },
      ]),
      PATH,
    );

    expect(bars()).toEqual(["−210%", "E30%", "+160%"]);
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

    expect(headline()).toHaveTextContent(/^Most likely\+145% chance$/);
    expect(highlighted()).toEqual(["+145%"]);
  });

  it("shows on a phone too", async () => {
    stubPhone();
    await renderLive(golfWithCut(), PATH);

    expect(headline()).toHaveTextContent("+1");
  });

  it("shows no card without a Cut distribution", async () => {
    await renderLive(golf(), PATH);

    expect(queryCard()).not.toBeInTheDocument();
  });
});

describe("Projected cut card behind badge", () => {
  const badge = () => within(card()).queryByText(/^behind \d+m$/);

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

describe("Projected cut card behind badge in hours", () => {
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

  it("shows hours on the card, and not again over the table, while a golfer is mid-round", async () => {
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
