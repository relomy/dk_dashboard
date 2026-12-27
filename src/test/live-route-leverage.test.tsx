import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  contestOf,
  load,
  renderLive,
  stubPhone,
  vipOf,
  type Json,
} from "./liveHarness";

// The feed's VIP order; the first is the focus when the URL names none.
const FIRST_VIP = "cglenn91";

const rail = () => screen.getByRole("complementary", { name: "Leverage" });

const section = (name: string) =>
  within(within(rail()).getByRole("region", { name }));

/** The rows of one swing group, as "name share", the screen reader's words left in. */
const side = (name: "Fade" | "Have" | "Not known yet") =>
  within(section("Swing players").getByRole("list", { name }))
    .getAllByRole("listitem")
    .map((row) => row.textContent);

const names = (group: "Fade" | "Have" | "Not known yet") =>
  side(group).map((row) => row.split("share below cash")[0]);

const bar = (name: string) =>
  section("Ownership left").getByRole("group", { name });

const widthOf = (group: HTMLElement) =>
  parseFloat(group.querySelector<HTMLElement>('[data-bar="own"]')!.style.width);

const markOf = (group: HTMLElement) =>
  parseFloat(
    group.querySelector<HTMLElement>('[data-mark="field"]')!.style.left,
  );

/** The VIPs view focused on a captured VIP. */
const vipView = (snapshot: Json, name: string) =>
  `/live/nfl?view=vips&vip=${String(vipOf(snapshot, name).entry_key)}`;

function setUpcoming(snapshot: Json, sport = "nfl") {
  contestOf(snapshot, sport).state = "upcoming";
  contestOf(snapshot, sport).start_time = "2030-10-04T17:00:00Z";
}

// NFL swing players, most owned first: Parker Washington, Trevor Lawrence, Jeremiyah Love, Garrett Wilson,
// Rams, Chase Brown, Dontayvion Wicks, Ja'Marr Chase, Cardinals, Josh Allen. Every one is in progress.
// cglenn91 (the first VIP) rosters Lawrence, Brown, Wilson, Wicks and the Rams; Cubbiesftw23 rosters
// Lawrence, Love, Wilson, Washington and the Rams.

describe("the desktop rail", () => {
  describe("placement", () => {
    it("sits beside the main area with swing players, ownership left, then the leaders", async () => {
      await renderLive(load());

      expect(
        within(rail())
          .getAllByRole("heading", { level: 2 })
          .map((heading) => heading.textContent),
      ).toEqual(["Swing players", "Ownership left", "Most ownership left"]);
      expect(rail().textContent).not.toMatch(
        /non-cashing|partial|uniqueness|points/i,
      );
    });

    it("gives way to the Leverage view in the centre on a wide screen", async () => {
      await renderLive(load(), "/live/nfl?view=leverage");

      expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
      expect(
        screen.getByRole("region", { name: "Position" }),
      ).toHaveTextContent("than the field");
      expect(
        screen.getAllByRole("heading", { name: "Swing players" }),
      ).toHaveLength(1);
      expect(
        screen.queryByRole("table", { name: /players/i }),
      ).not.toBeInTheDocument();
    });

    it("is its own tab on phones and stays off the other tabs", async () => {
      stubPhone();
      await renderLive(load());

      expect(
        screen.queryByRole("heading", { name: "Swing players" }),
      ).not.toBeInTheDocument();
      fireEvent.click(
        within(
          screen.getByRole("navigation", { name: /live tabs/i }),
        ).getByRole("link", { name: "Leverage" }),
      );

      expect(
        screen.getByRole("heading", { name: "Swing players" }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    });
  });

  describe("swing players", () => {
    it("groups them as Fade and Have for the first VIP, with whole percentages", async () => {
      await renderLive(load());

      expect(
        section("Swing players").getByText(
          "Share of entries below cash with each one",
        ),
      ).toBeInTheDocument();
      expect(
        section("Swing players")
          .getAllByRole("heading", { level: 3 })
          .map((heading) => heading.parentElement?.textContent),
      ).toEqual([
        `Fade${FIRST_VIP} doesn't have them`,
        `Have${FIRST_VIP} has them too`,
      ]);
      expect(side("Fade")[0]).toBe("Parker Washingtonshare below cash 84%");
      expect(names("Fade")).toEqual([
        "Parker Washington",
        "Jeremiyah Love",
        "Ja'Marr Chase",
        "Cardinals",
        "Josh Allen",
      ]);
      expect(names("Have")).toEqual([
        "Trevor Lawrence",
        "Garrett Wilson",
        "Rams",
        "Chase Brown",
        "Dontayvion Wicks",
      ]);
    });

    it("follows the VIP in focus, on the VIPs view and from a link on Players", async () => {
      const snapshot = load();
      const key = String(vipOf(snapshot, "Cubbiesftw23").entry_key);
      for (const path of [
        vipView(snapshot, "Cubbiesftw23"),
        `/live/nfl?vip=${key}`,
      ]) {
        // oxlint-disable-next-line eslint/no-await-in-loop -- Check each route before mounting the next one.
        await renderLive(snapshot, path);
        expect(names("Have")).toContain("Parker Washington");
        expect(
          section("Swing players").getByText("Cubbiesftw23 has them too"),
        ).toBeInTheDocument();
        cleanup();
      }
    });

    it("names the Train in focus on the Trains view", async () => {
      // The largest train (×312) rosters Lawrence, Brown, Love, Wilson, Washington and the Rams; the
      // next (×76) drops Brown.
      await renderLive(load(), "/live/nfl?view=trains");

      expect(
        section("Swing players").getByText("×312 train doesn't have them"),
      ).toBeInTheDocument();
      expect(names("Have")).toContain("Chase Brown");

      fireEvent.click(
        within(
          screen.getByRole("navigation", { name: /live views/i }),
        ).getByRole("link", { name: /×76/ }),
      );
      expect(
        section("Swing players").getByText("×76 train has them too"),
      ).toBeInTheDocument();
      expect(names("Fade")).toContain("Chase Brown");
    });

    it("says Not known yet, not Fade, for a player a locked slot could hide", async () => {
      // Hand-built: the fixture's swing players are all in progress. cglenn91 has locked slots.
      const snapshot = load();
      for (const player of snapshot.sports.nfl.players)
        if (player.name === "Josh Allen") player.game_status = "Pre-Game";
      await renderLive(snapshot);

      expect(names("Not known yet")).toEqual(["Josh Allen"]);
      expect(names("Fade")).not.toContain("Josh Allen");
      expect(
        section("Swing players").getByText("could be in a locked slot"),
      ).toBeInTheDocument();
    });

    it("lists them in one group when there is no lineup to compare with", async () => {
      const snapshot = load();
      contestOf(snapshot).vip_lineups = [];
      await renderLive(snapshot);

      expect(
        within(
          section("Swing players").getByRole("list", { name: "Swing players" }),
        ).getAllByRole("listitem"),
      ).toHaveLength(10);
      expect(rail().textContent).not.toMatch(/Fade|Have/);
    });

    it("tells apart a share that is missing, one that is zero and an empty list", async () => {
      const snapshot = load();
      const [first, second] =
        contestOf(snapshot).metrics.threat.top_swing_players;
      delete first.ownership_remaining_pct;
      second.ownership_remaining_pct = 0;
      await renderLive(snapshot);

      expect(side("Fade")[0]).toBe(
        "Parker Washingtonshare below cash –unavailable",
      );
      expect(side("Have")[0]).toBe("Trevor Lawrenceshare below cash 0%");
      cleanup();

      contestOf(snapshot).metrics.threat.top_swing_players = [];
      await renderLive(snapshot);
      expect(
        section("Swing players").getByText("No swing players right now."),
      ).toBeInTheDocument();
    });
  });

  describe("ownership left", () => {
    it("shows each VIP against the field average in words and as a bar", async () => {
      await renderLive(load());

      expect(
        section("Ownership left").getByText(
          "The mark is the field average, 247%",
        ),
      ).toBeInTheDocument();
      expect(bar("tuck8989")).toHaveTextContent(
        "tuck8989203% ownership left, 44 rarer",
      );
      expect(bar("EmpireMaker2")).toHaveTextContent(
        "EmpireMaker2374% ownership left, 127 chalkier",
      );
      expect(widthOf(bar("tuck8989"))).toBeLessThan(markOf(bar("tuck8989")));
      expect(widthOf(bar("EmpireMaker2"))).toBeGreaterThan(
        markOf(bar("EmpireMaker2")),
      );
      expect(widthOf(bar("EmpireMaker2"))).toBeLessThanOrEqual(100);
    });

    it("says Level in the phone's word", async () => {
      const snapshot = load();
      for (const row of contestOf(snapshot).metrics.threat
        .vip_vs_field_leverage)
        if (row.display_name === "tuck8989") row.vip_remaining_pct = 246.89;
      await renderLive(snapshot);

      expect(bar("tuck8989")).toHaveTextContent("Level");
    });

    it("tells apart a VIP whose figure is missing from one with nothing left", async () => {
      const snapshot = load();
      for (const row of contestOf(snapshot).metrics.threat
        .vip_vs_field_leverage) {
        if (row.display_name === "tuck8989") delete row.vip_remaining_pct;
        if (row.display_name === "Aj_cray") row.vip_remaining_pct = 0;
      }
      await renderLive(snapshot);

      expect(bar("tuck8989")).toHaveTextContent(/^tuck8989–$/);
      expect(bar("tuck8989").querySelector("[data-bar]")).toBeNull();
      expect(bar("Aj_cray")).toHaveTextContent("0% ownership left, 247 rarer");
      expect(widthOf(bar("Aj_cray"))).toBe(0);
    });

    it("says so when no VIP is tracked", async () => {
      const snapshot = load();
      contestOf(snapshot).vip_lineups = [];
      await renderLive(snapshot);

      expect(
        section("Ownership left").getByText(
          "No VIPs to compare with the field.",
        ),
      ).toBeInTheDocument();
    });
  });

  describe("most ownership left", () => {
    const rows = () =>
      section("Most ownership left").getAllByRole("row").slice(1);

    it("lists rank, entry, PMR and ownership left, without points", async () => {
      await renderLive(load());

      expect(
        section("Most ownership left")
          .getAllByRole("columnheader")
          .map((cell) => cell.textContent),
      ).toEqual(["#Rank", "entry", "PMR", "left"]);
      expect(rows()).toHaveLength(10);
      expect(
        within(rows()[0])
          .getAllByRole("cell")
          .map((cell) => cell.textContent),
      ).toEqual(["183", "DrEvil1996", "300", "388%"]);
    });

    it("says there are none for a present but empty list", async () => {
      const snapshot = load();
      contestOf(snapshot).ownership_watchlist.entries = [];
      await renderLive(snapshot);

      expect(
        section("Most ownership left").getByText("No ownership leaders yet."),
      ).toBeInTheDocument();
    });
  });

  describe("when there is nothing to compare", () => {
    it.each([
      {
        sport: "nfl",
        opens: "Leverage opens at kickoff, when lineups are revealed.",
      },
      {
        sport: "nba",
        opens: "Leverage opens at tip-off, when lineups are revealed.",
      },
    ])(
      "before the start shows one note in the $sport word and no Fade",
      async ({ sport, opens }) => {
        const snapshot = load();
        snapshot.sports[sport] = snapshot.sports.nfl;
        setUpcoming(snapshot, sport);
        await renderLive(snapshot, `/live/${sport}`);

        expect(rail()).toHaveTextContent(new RegExp(`^Leverage${opens}$`));
        expect(rail().textContent).not.toContain("Fade");
      },
    );

    it("shows one note once the contest is final", async () => {
      const snapshot = load();
      contestOf(snapshot).state = "completed";
      await renderLive(snapshot);

      expect(rail()).toHaveTextContent(
        /^LeverageNo ownership left\. Every game is final, so nothing can swing\.$/,
      );
    });

    it("gives golf one note, then the leaders when the feed has them", async () => {
      const snapshot = load();
      contestOf(snapshot, "golf").ownership_watchlist =
        contestOf(snapshot).ownership_watchlist;
      await renderLive(snapshot, "/live/golf");

      expect(
        within(rail())
          .getAllByRole("heading")
          .map((heading) => heading.textContent),
      ).toEqual(["Most ownership left"]);
      expect(rail()).toHaveTextContent(
        /^Golf has no swing players or field average\. Its feed doesn't say who has finished\./,
      );
    });

    it("gives golf only the first sentence before the start", async () => {
      const snapshot = load();
      setUpcoming(snapshot, "golf");
      await renderLive(snapshot, "/live/golf");

      expect(rail()).toHaveTextContent(
        /^Golf has no swing players or field average\.$/,
      );
    });

    it("keeps the leaders under one note when both figures are missing", async () => {
      const snapshot = load();
      const contest = contestOf(snapshot);
      delete contest.metrics.threat;
      delete contest.ownership_watchlist.ownership_remaining_total_pct;
      await renderLive(snapshot);

      expect(rail()).toHaveTextContent(
        /^Swing players and the field average aren't in this contest's feed\./,
      );
      expect(
        within(rail())
          .getAllByRole("heading")
          .map((heading) => heading.textContent),
      ).toEqual(["Most ownership left"]);
    });

    it("puts one line in place of swing players when only they are missing", async () => {
      const snapshot = load();
      delete contestOf(snapshot).metrics.threat;
      await renderLive(snapshot);

      expect(rail()).toHaveTextContent(
        "Swing players aren't in this contest's feed.",
      );
      expect(
        within(rail())
          .getAllByRole("heading")
          .map((heading) => heading.textContent),
      ).toEqual(["Ownership left", "Most ownership left"]);
    });

    it("puts one line in place of ownership left when only the field average is missing", async () => {
      const snapshot = load();
      const contest = contestOf(snapshot);
      delete contest.ownership_watchlist;
      delete contest.metrics.threat.field_remaining_pct;
      for (const row of contest.metrics.threat.vip_vs_field_leverage)
        delete row.field_remaining_pct;
      await renderLive(snapshot);

      expect(rail()).toHaveTextContent(
        "The field average isn't in this contest's feed.",
      );
      expect(
        within(rail())
          .getAllByRole("heading", { level: 2 })
          .map((heading) => heading.textContent),
      ).toEqual(["Swing players"]);
    });
  });
});
