import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  contestOf,
  load,
  renderLive,
  stubPhone,
  vipOf,
  type Json,
} from "./liveHarness";

/* oxlint-disable typescript/no-unsafe-assignment, typescript/no-unsafe-member-access, typescript/no-unsafe-call -- Fixtures are reshaped as raw JSON. */

// The captured NFL contest: field 246.89%, EmpireMaker2 373.51% with 3 locked slots, tuck8989 202.82%
// with 4. Every pool player is in progress.

beforeEach(stubPhone);

const view = (snapshot: Json, name: string) =>
  `/live/nfl?view=leverage&vip=${String(vipOf(snapshot, name).entry_key)}`;

const panel = () => screen.getByRole("region", { name: "Position" });

const tab = (name: string) =>
  within(screen.getByRole("navigation", { name: "VIPs" })).getByRole("link", {
    name: new RegExp(name),
  });

const barPx = () =>
  parseFloat(
    panel().querySelector<HTMLElement>('[data-bar="own"]')!.style.width,
  );

const fieldPx = () =>
  parseFloat(
    panel().querySelector<HTMLElement>('[data-mark="field"]')!.style.left,
  );

const names = (side: string) =>
  within(screen.getByRole("list", { name: side }))
    .getAllByRole("listitem")
    .map((row) => row.textContent);

const fact = (name: string) => screen.getByRole("group", { name }).textContent;

const text = () => document.body.textContent;

/** The leverage row the panel reads a VIP's own figure from. */
const leverageRow = (snapshot: Json, name: string): Json =>
  contestOf(snapshot).metrics.threat.vip_vs_field_leverage.find(
    (row: Json) => row.display_name === name,
  );

function setUpcoming(snapshot: Json, sport = "nfl") {
  contestOf(snapshot, sport).state = "upcoming";
  contestOf(snapshot, sport).start_time = "2030-10-04T17:00:00Z";
}

describe("a VIP against the field", () => {
  it.each([
    {
      name: "EmpireMaker2",
      word: "127 chalkier",
      status: "Chalkier than the field",
      headline: "374%",
      side: "points over the field",
      difference: "127",
      sentence:
        "Many entries share EmpireMaker2's remaining players, so they mostly move with the pack. 3 locked slots aren't counted.",
      bar: 1,
    },
    {
      name: "tuck8989",
      word: "44 rarer",
      status: "Rarer than the field",
      headline: "203%",
      side: "points under the field",
      difference: "44",
      sentence:
        "Fewer entries share tuck8989's remaining players, so they can still pull away or fall behind. 4 locked slots aren't counted.",
      bar: -1,
    },
  ])("agrees from tab to sentence for $word", async (vip) => {
    const snapshot = load();
    await renderLive(snapshot, view(snapshot, vip.name));

    expect(tab(vip.name)).toHaveTextContent(vip.word);
    expect(tab(vip.name)).toHaveAttribute("aria-current", "page");
    const shown = within(panel());
    expect(shown.getByText(vip.status)).toBeInTheDocument();
    expect(shown.getByText(vip.headline)).toBeInTheDocument();
    expect(shown.getByText(vip.difference)).toBeInTheDocument();
    expect(shown.getByText(vip.side)).toBeInTheDocument();
    expect(shown.getByText(vip.sentence)).toBeInTheDocument();
    expect(shown.getByText("field 247%")).toBeInTheDocument();
    expect(Math.sign(barPx() - fieldPx())).toBe(vip.bar);
    expect(text()).not.toContain("Partial");
  });

  it("agrees for a level VIP, with no difference to show", async () => {
    const snapshot = load();
    leverageRow(snapshot, "tuck8989").vip_remaining_pct = 246.7;
    await renderLive(snapshot, view(snapshot, "tuck8989"));

    expect(tab("tuck8989")).toHaveTextContent("Level");
    const shown = within(panel());
    expect(shown.getByText("Level with the field")).toBeInTheDocument();
    expect(shown.getByText("247%")).toBeInTheDocument();
    expect(shown.queryByText(/points (over|under)/)).not.toBeInTheDocument();
    expect(
      shown.getByText(
        "tuck8989's remaining players are about as common as the field's. 4 locked slots aren't counted.",
      ),
    ).toBeInTheDocument();
    expect(Math.abs(barPx() - fieldPx())).toBeLessThan(1);
  });

  it("says some slots aren't counted when the figure is partial with no locked slot", async () => {
    const snapshot = load();
    const vip = vipOf(snapshot, "tuck8989");
    vip.players_live = vip.players_live.filter((row: Json) => !row.is_locked);
    await renderLive(snapshot, view(snapshot, "tuck8989"));

    expect(panel()).toHaveTextContent("Some slots aren't counted.");
  });

  it("pins all six VIPs and describes them in words", async () => {
    await renderLive(load(), "/live/nfl?view=leverage");

    expect(panel().querySelectorAll("[data-pin]")).toHaveLength(6);
    expect(within(panel()).getByRole("img")).toHaveAccessibleName(
      /field average of 247%.*tuck8989 203%.*EmpireMaker2 374%/,
    );
  });

  it("switches VIP from the tabs", async () => {
    await renderLive(load(), "/live/nfl?view=leverage");

    fireEvent.click(tab("tuck8989"));
    expect(within(panel()).getByText("203%")).toBeInTheDocument();
    expect(fact("tuck8989")).toContain("390PMR");
  });

  it("shows the same layout on a wide screen", async () => {
    vi.unstubAllGlobals();
    await renderLive(load(), "/live/nfl?view=leverage");

    expect(panel()).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "VIPs" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("complementary", { name: "Leverage" }),
    ).not.toBeInTheDocument();
  });
});

describe("facts, swing players and leaders", () => {
  it("replaces the Non-cashing summary with three facts and no player list", async () => {
    await renderLive(load(), "/live/nfl?view=leverage");

    // No top bar shows the cash line on phones, so it sits beside the count.
    expect(fact("Below cash")).toBe("Below cash824entries, cash 31.24");
    expect(fact("Their PMR")).toBe("Their PMR369.4average");
    expect(fact("cglenn91")).toMatch(/PMR$/);
    expect(text()).not.toContain("Non-cashing");
  });

  it("shows a dash for a figure the feed lacks", async () => {
    const snapshot = load();
    delete contestOf(snapshot).metrics.non_cashing;
    await renderLive(snapshot, "/live/nfl?view=leverage");

    expect(fact("Below cash")).toBe("Below cash—not in feed");
  });

  it("groups swing players by the selected lineup, Fade first, under the share's own label", async () => {
    await renderLive(load(), "/live/nfl?view=leverage");

    expect(
      screen.getByText("Share of entries below cash with each one"),
    ).toBeInTheDocument();
    expect(text()).not.toContain("Unfinished, most owned");
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
    ).toEqual(["Fade", "Have"]);
    expect(screen.getByText("cglenn91 doesn't have them")).toBeInTheDocument();
    expect(screen.getByText("cglenn91 has them too")).toBeInTheDocument();
    expect(names("Have")).toHaveLength(5);
    expect(names("Fade")[0]).toMatch(/Parker Washington.*share below cash 84%/);
  });

  it("puts a player a locked slot could hide under Not known yet", async () => {
    const snapshot = load();
    for (const player of snapshot.sports.nfl.players)
      if (player.name === "Jeremiyah Love")
        player.game_status = "ARI@NYG 08:20PM ET";
    await renderLive(snapshot, "/live/nfl?view=leverage");

    expect(screen.getByText("could be in a locked slot")).toBeInTheDocument();
    expect(names("Not known yet")).toEqual([
      expect.stringContaining("Jeremiyah Love"),
    ]);
  });

  it("lists swing players without groups for a lineup with nothing revealed", async () => {
    const snapshot = load();
    const vip = vipOf(snapshot, "cglenn91");
    vip.players_live = vip.players_live.map((row: Json) => ({
      is_locked: true,
      slot: row.slot,
    }));
    await renderLive(snapshot, view(snapshot, "cglenn91"));

    expect(screen.queryByRole("heading", { level: 3 })).not.toBeInTheDocument();
    expect(names("Swing players")).toHaveLength(10);
  });

  it("shows leaders with rank, PMR and own left, without points, and marks VIPs", async () => {
    const snapshot = load();
    contestOf(snapshot).ownership_watchlist.entries[0].entry_key = vipOf(
      snapshot,
      "tuck8989",
    ).entry_key;
    await renderLive(snapshot, "/live/nfl?view=leverage");

    const table = within(screen.getByRole("table"));
    expect(
      table.getAllByRole("columnheader").map((h) => h.textContent),
    ).toEqual(["#Rank", "entry", "PMR", "own left"]);
    const rows = table.getAllByRole("row").slice(1);
    expect(
      within(rows[0])
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["183", "TUVIP DrEvil1996", "300", "388%"]);
    expect(rows[1]).not.toHaveTextContent("VIP");
  });
});

describe("states with less to compare", () => {
  it("shows only the start before the contest", async () => {
    const snapshot = load();
    setUpcoming(snapshot);
    await renderLive(snapshot, "/live/nfl?view=leverage");

    expect(panel()).toHaveTextContent("Not started");
    expect(panel()).toHaveTextContent(
      "Leverage opens at kickoff, when lineups are revealed.",
    );
    expect(screen.queryByRole("navigation", { name: "VIPs" })).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    expect(text()).not.toContain("Swing players");
  });

  it.each([
    [
      "the contest is completed",
      (s: Json) => (contestOf(s).state = "completed"),
    ],
    [
      "every player is final",
      (s: Json) => {
        for (const player of s.sports.nfl.players) player.game_status = "Final";
      },
    ],
  ])("says nothing can swing when %s", async (_, alter) => {
    const snapshot = load();
    alter(snapshot);
    await renderLive(snapshot, "/live/nfl?view=leverage");

    expect(panel()).toHaveTextContent("Final0% left");
    expect(panel()).toHaveTextContent(
      "No ownership left. Every game is final, so nothing can swing.",
    );
    expect(screen.queryByRole("table")).toBeNull();
    expect(text()).not.toContain("Swing players");
  });

  it("gives golf a note and the leaders when the feed has them, no panel", async () => {
    const snapshot = load();
    contestOf(snapshot, "golf").ownership_watchlist =
      contestOf(snapshot).ownership_watchlist;
    await renderLive(snapshot, "/live/golf?view=leverage");

    expect(text()).toContain(
      "Golf has no swing players or field average. Its feed doesn't say who has finished.",
    );
    expect(screen.queryByRole("region", { name: "Position" })).toBeNull();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("promises golf nothing before the start", async () => {
    const snapshot = load();
    setUpcoming(snapshot, "golf");
    await renderLive(snapshot, "/live/golf?view=leverage");

    expect(text()).toContain("Golf has no swing players or field average.");
    expect(text()).not.toContain("who has finished");
    expect(text()).not.toContain("Leverage opens");
  });

  it("says both parts are missing, then lists the leaders", async () => {
    const snapshot = load();
    delete contestOf(snapshot).metrics.threat;
    delete contestOf(snapshot).ownership_watchlist
      .ownership_remaining_total_pct;
    await renderLive(snapshot, "/live/nfl?view=leverage");

    expect(text()).toContain(
      "Swing players and the field average aren't in this contest's feed.",
    );
    expect(screen.queryByRole("region", { name: "Position" })).toBeNull();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("keeps the panel when only swing players are missing", async () => {
    const snapshot = load();
    contestOf(snapshot).standings.push({
      entry_key: vipOf(snapshot, "cglenn91").entry_key,
      ownership_remaining_total_pct: 262.59,
    });
    delete contestOf(snapshot).metrics.threat;
    await renderLive(snapshot, "/live/nfl?view=leverage");

    expect(panel()).toHaveTextContent("Chalkier than the field");
    expect(text()).toContain("Swing players aren't in this contest's feed.");
  });

  it("keeps swing players when only the field average is missing", async () => {
    const snapshot = load();
    const { threat } = contestOf(snapshot).metrics;
    delete threat.field_remaining_pct;
    for (const row of threat.vip_vs_field_leverage)
      delete row.field_remaining_pct;
    delete contestOf(snapshot).ownership_watchlist
      .ownership_remaining_total_pct;
    await renderLive(snapshot, view(snapshot, "tuck8989"));

    expect(tab("tuck8989")).toHaveTextContent("203% left");
    expect(panel()).toHaveTextContent(
      "The field average isn't in this contest's feed.",
    );
    expect(names("Have").length).toBeGreaterThan(0);
  });

  it("says a VIP's own figure is missing", async () => {
    const snapshot = load();
    delete leverageRow(snapshot, "tuck8989").vip_remaining_pct;
    await renderLive(snapshot, view(snapshot, "tuck8989"));

    expect(tab("tuck8989")).toHaveTextContent("–");
    expect(panel()).toHaveTextContent(
      "tuck8989's ownership left isn't in this contest's feed.",
    );
  });

  it("says there are no VIPs, with one swing list", async () => {
    const snapshot = load();
    contestOf(snapshot).vip_lineups = [];
    await renderLive(snapshot, "/live/nfl?view=leverage");

    expect(
      screen.getByText("No VIPs to compare with the field."),
    ).toBeInTheDocument();
    expect(names("Swing players")).toHaveLength(10);
  });

  it("says when the lists are present but empty", async () => {
    const snapshot = load();
    contestOf(snapshot).metrics.threat.top_swing_players = [];
    contestOf(snapshot).ownership_watchlist.entries = [];
    await renderLive(snapshot, "/live/nfl?view=leverage");

    expect(screen.getByText("No swing players right now.")).toBeInTheDocument();
    expect(screen.getByText("No ownership leaders yet.")).toBeInTheDocument();
  });
});
