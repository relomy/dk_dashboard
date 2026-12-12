import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import golfGolden from "../../contract/goldens/golf.json";
import {
  load,
  playerRow,
  playersTable,
  renderLive,
  stubPhone,
  type Json,
} from "./liveHarness";

// Live golf on the Live route, over the producer's synthetic golf golden: a snapshot taken at
// 12:00:00Z whose DataGolf update time is 11:56:30Z, with every golfer but Sahith Theegala matched.

const PATH = "/live/golf";

function golf(): Json {
  return structuredClone(golfGolden);
}

/** A golfer's cell under a Players table column. */
function cell(golfer: string, column: string) {
  const headers = within(playersTable())
    .getAllByRole("columnheader")
    .map((header) => header.textContent);
  const index = headers.indexOf(column);
  if (index < 0)
    throw new Error(`No ${column} column among ${headers.join(", ")}`);
  return within(playerRow(golfer)).getAllByRole("cell")[index];
}

describe("golf Players table", () => {
  it("shows each golfer's position, score to par and holes completed", async () => {
    await renderLive(golf(), PATH);

    expect(cell("Scottie Scheffler", "Pos")).toHaveTextContent(/^1$/);
    expect(cell("Scottie Scheffler", "To Par")).toHaveTextContent(/^−11$/);
    expect(cell("Scottie Scheffler", "Thru")).toHaveTextContent(/^F$/);
    expect(cell("Xander Schauffele", "Pos")).toHaveTextContent(/^T63$/);
    expect(cell("Xander Schauffele", "To Par")).toHaveTextContent(/^\+3$/);
    expect(cell("Xander Schauffele", "Thru")).toHaveTextContent(/^9$/);
    expect(cell("Matthew Fitzpatrick", "To Par")).toHaveTextContent(/^E$/);
  });

  it("shows the tee time of a golfer who has not started in place of holes completed", async () => {
    await renderLive(golf(), PATH);

    expect(cell("Jon Rahm", "Thru")).toHaveTextContent(/^1:45$/);
  });

  it("leaves blank what a golfer's Live golf lacks, or the whole of a golfer without it", async () => {
    await renderLive(golf(), PATH);

    expect(cell("Viktor Hovland", "Pos")).toHaveTextContent(/^WD$/);
    expect(cell("Viktor Hovland", "To Par")).toHaveTextContent(/^—$/);
    expect(cell("Viktor Hovland", "Thru")).toHaveTextContent(/^—$/);
    expect(cell("Sahith Theegala", "Pos")).toHaveTextContent(/^—$/);
    expect(cell("Sahith Theegala", "To Par")).toHaveTextContent(/^—$/);
    expect(cell("Sahith Theegala", "Thru")).toHaveTextContent(/^—$/);
  });
});

describe("golf VIP slots", () => {
  /** The VIP lineup card naming a golfer. */
  function slotCard(golfer: string) {
    const card = screen
      .getAllByRole("listitem")
      .find((item) => within(item).queryByText(golfer));
    if (!card) throw new Error(`No lineup card for ${golfer}`);
    return within(card);
  }

  it("shows each golfer's position and holes completed or tee time inline", async () => {
    await renderLive(golf(), `${PATH}?view=vips`);

    expect(slotCard("Rory McIlroy").getByText("3 · 14")).toBeInTheDocument();
    expect(slotCard("Jon Rahm").getByText("T5 · 1:45")).toBeInTheDocument();
    expect(slotCard("Viktor Hovland").getByText("WD")).toBeInTheDocument();
  });

  it("shows nothing inline for a golfer without Live golf", async () => {
    const snapshot = golf();
    for (const player of snapshot.sports.golf.players) delete player.live_golf;

    await renderLive(snapshot, `${PATH}?view=vips`);

    expect(slotCard("Rory McIlroy").queryByText(/·/)).not.toBeInTheDocument();
  });
});

describe("golfers without Live golf", () => {
  const count = () => screen.queryByText(/without live golf/i);

  function dropLiveGolf(snapshot: Json, ...golfers: string[]) {
    for (const player of snapshot.sports.golf.players)
      if (golfers.includes(player.name)) delete player.live_golf;
    return snapshot;
  }

  it("counts the golfers in the pool that lack it", async () => {
    await renderLive(golf(), PATH);

    expect(count()).toHaveTextContent("1 golfer without live golf");
  });

  it("keeps the count of the whole pool while the table is searched", async () => {
    await renderLive(dropLiveGolf(golf(), "Rory McIlroy", "Jon Rahm"), PATH);

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "Scheffler" },
    });

    expect(count()).toHaveTextContent("3 golfers without live golf");
  });

  it("shows no count when every golfer has it", async () => {
    const snapshot = golf();
    snapshot.sports.golf.players = snapshot.sports.golf.players.filter(
      (player: Json) => player.live_golf,
    );

    await renderLive(snapshot, PATH);

    expect(count()).not.toBeInTheDocument();
  });

  it("shows blank columns and no count when no golfer has it", async () => {
    const snapshot = golf();
    for (const player of snapshot.sports.golf.players) delete player.live_golf;

    await renderLive(snapshot, PATH);

    for (const column of ["Pos", "To Par", "Thru"])
      expect(cell("Scottie Scheffler", column)).toHaveTextContent(/^—$/);
    expect(count()).not.toBeInTheDocument();
  });

  it("treats every DraftKings golf sport the same", async () => {
    const snapshot = golf();
    snapshot.sports.pgashowdown = snapshot.sports.golf;
    delete snapshot.sports.golf;

    await renderLive(snapshot, "/live/pgashowdown");

    expect(cell("Scottie Scheffler", "Thru")).toHaveTextContent(/^F$/);
    expect(count()).toHaveTextContent("1 golfer without live golf");
  });

  it("leaves a non-golf sport's table as it was", async () => {
    await renderLive(load(), "/live/nfl");

    const headers = within(playersTable())
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).not.toContain("To Par");
    expect(headers).not.toContain("Thru");
    expect(count()).not.toBeInTheDocument();
  });
});

describe("golf Players list on a phone", () => {
  it("shows each golfer's standing and the unmatched count", async () => {
    stubPhone();
    await renderLive(golf(), PATH);

    const list = screen.getByRole("list", { name: /players/i });
    expect(within(list).getByText("3 · −8 · 14")).toBeInTheDocument();
    expect(within(list).getByText("T5 · −6 · 1:45")).toBeInTheDocument();
    expect(screen.getByText(/without live golf/i)).toHaveTextContent(
      "1 golfer without live golf",
    );
  });
});

describe("behind badge", () => {
  const badge = () => screen.queryByText(/^behind \d+m$/);

  /** The golden taken at `snapshotAt`; its DataGolf update time is 11:56:30Z. */
  function takenAt(snapshotAt: string) {
    const snapshot = golf();
    snapshot.snapshot_at = snapshotAt;
    return snapshot;
  }

  it("shows nothing when DataGolf lags the snapshot by under 15 minutes", async () => {
    await renderLive(takenAt("2026-10-04T12:11:29Z"), PATH);

    expect(badge()).not.toBeInTheDocument();
  });

  it("shows the lag once DataGolf lags the snapshot by 15 minutes", async () => {
    await renderLive(takenAt("2026-10-04T12:11:30Z"), PATH);

    expect(badge()).toHaveTextContent("behind 15m");
  });

  it("shows the lag in whole minutes on a phone too", async () => {
    stubPhone();
    await renderLive(takenAt("2026-10-04T12:15:10Z"), PATH);

    expect(badge()).toHaveTextContent("behind 18m");
  });
});
