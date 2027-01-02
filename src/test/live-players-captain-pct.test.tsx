import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import olderMock from "../../public/mock/snapshots/live-mock-nba-showdown-captain.json";
import mock from "../../public/mock/snapshots/live-mock-showdown-vip-captains.json";
import { columns, golf, PATH } from "./liveGolfTestKit";
import {
  contestOf,
  load,
  playerRow,
  renderLive,
  setPlayers,
  stubPhone,
  type Json,
} from "./liveHarness";

// How much of the field captained each player, on the Players page. The captured snapshot the harness
// loads is a classic contest, so the cases are hand-built or read from the mocks.

const SHOWDOWN = "/live/nbashowdown";

type Golf = { sports: { golf: { contests: { name: string }[] } } };

/** Players with these captain shares; one without a share leaves the field off its row. */
function pool(...shares: (number | undefined)[]): object {
  const snapshot = load() as object;
  setPlayers(
    snapshot,
    shares.map((share, at) => ({
      name: `P${at}`,
      ownership_pct: 90 - at,
      // JSON drops an undefined share.
      captain_ownership_pct: share,
    })),
  );
  return snapshot;
}

const phoneRow = (player: string) =>
  screen.getByText(player, { selector: "[data-row-name]" }).closest("button")!;

/** The row's captain figure as read out, and whether it is muted; null when it has none. */
function cpt(player: string) {
  const label = within(phoneRow(player)).queryByText(/^captain ownership/);
  if (!label) return null;
  const figure = label.parentElement!;
  return {
    read: figure.textContent,
    muted: figure.classList.contains("text-muted-foreground"),
  };
}

const headings = () =>
  Array.from(
    screen.getByRole("group", { name: "Sort by" }).parentElement!.children,
  )
    .slice(1)
    .map((heading) => heading.textContent);

const sortBy = (label: RegExp) =>
  fireEvent.click(
    within(screen.getByRole("group", { name: "Sort by" })).getByRole("button", {
      name: label,
    }),
  );

describe("phone Players captain ownership", () => {
  it("takes Value's place, in whole percent, muted under 5%", async () => {
    stubPhone();
    await renderLive(pool(76.4, 5, 4.4, 4.6, 0.4, 0, undefined));

    expect(headings()).toEqual(["pts", "cpt %"]);
    expect([0, 1, 2, 3, 4, 5, 6].map((at) => cpt(`P${at}`))).toEqual([
      { read: "captain ownership 76%", muted: false },
      { read: "captain ownership 5%", muted: false },
      { read: "captain ownership 4%", muted: true },
      { read: "captain ownership 5%", muted: false },
      { read: "captain ownership <1%", muted: true },
      { read: "captain ownership 0%", muted: true },
      // The dash a missing figure draws.
      { read: "captain ownership –unavailable", muted: false },
    ]);
    expect(phoneRow("P0")).not.toHaveTextContent("val ");
    expect(phoneRow("P0")).not.toHaveTextContent("CPT");
  });

  it("follows the sort: second place, and gone where Value was not", async () => {
    stubPhone();
    await renderLive(pool(76));

    sortBy(/^Points/);
    expect(headings()).toEqual(["own %", "cpt %"]);

    sortBy(/^Value/);
    expect(headings()).toEqual(["own %", "pts"]);
    expect(phoneRow("P0")).toHaveTextContent("val 2.0");
    expect(cpt("P0")).toBeNull();

    sortBy(/^Salary/);
    expect(headings()).toEqual(["own %", "pts"]);
  });

  it("shows neither before the contest starts", async () => {
    stubPhone();
    const snapshot = pool(76);
    (contestOf(snapshot) as { state: string }).state = "upcoming";
    await renderLive(snapshot);

    expect(screen.queryByText(/^captain ownership/)).not.toBeInTheDocument();
  });

  it("shows Value on a snapshot without the field", async () => {
    stubPhone();
    await renderLive(structuredClone(olderMock) as Json, SHOWDOWN);

    expect(headings()).toEqual(["pts", "val"]);
    expect(screen.queryByText(/^captain ownership/)).not.toBeInTheDocument();
  });

  it("shows Value in a golf Showdown, which has no Captain", async () => {
    stubPhone();
    const snapshot = golf() as Golf;
    snapshot.sports.golf.contests[0].name = "PGA Showdown";
    await renderLive(snapshot, PATH);

    expect(headings()).toEqual(["pts", "val"]);
  });

  it("reads the Showdown mock", async () => {
    stubPhone();
    await renderLive(structuredClone(mock) as Json, SHOWDOWN);

    expect(cpt("Victor Wembanyama")?.read).toBe("captain ownership 48%");
    expect(cpt("Jaylen Brown")?.read).toBe("captain ownership <1%");
    expect(cpt("Harrison Barnes")?.read).toBe("captain ownership –unavailable");
  });
});

describe("desktop Players captain ownership", () => {
  const cellOf = (player: string) =>
    within(playerRow(player)).getAllByRole("cell")[columns().indexOf("Cpt")];

  it("adds a Cpt column after Own and keeps Value", async () => {
    await renderLive(pool(76.4, 0.4, 0, undefined));

    const names = columns().map((name) => name.replace(/[^A-Za-z]/g, ""));
    expect(names.slice(names.indexOf("Own"))).toEqual([
      "Own",
      "Cpt",
      "Points",
      "Value",
      "VIPs",
    ]);
    expect(
      ["P0", "P1", "P2", "P3"].map((name) => cellOf(name).textContent),
    ).toEqual(["76%", "<1%", "0%", "–unavailable"]);
    // Value is the column a narrow table drops.
    const value = within(playerRow("P0")).getAllByRole("cell")[
      columns().indexOf("Value")
    ];
    expect(value).toHaveClass("hidden");
    expect(cellOf("P0")).not.toHaveClass("hidden");
    expect(cellOf("P0").querySelector(".text-muted-foreground")).toBeNull();
    expect(cellOf("P2").querySelector(".text-muted-foreground")).not.toBeNull();
  });

  it.each([
    ["a snapshot without the field", olderMock, SHOWDOWN],
    ["a golf Showdown", golf(), PATH],
  ])("has no Cpt column on %s", async (_case, snapshot, path) => {
    await renderLive(structuredClone(snapshot) as Json, path);

    expect(columns()).toContain("Value");
    expect(columns()).not.toContain("Cpt");
  });
});
