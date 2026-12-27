import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  contestOf,
  load,
  rail,
  renderLive,
  setPlayers,
  setVips,
  stubPhone,
  type VipSpec,
} from "./liveHarness";
import { EMPIRE, VIPS, chips, stat, vipView } from "./liveVipTestKit";
import { position, status } from "./livePanelTestKit";

// The panel and facts strip leading a VIP, one test per state. The captured slate has only VIPs below
// the cash line (30.94 on 128.02 short by 0.3 for EmpireMaker2), so other states are hand-built.

/** One hand-built VIP; `delta` is their distance to cash. */
function withVip(vip: Partial<VipSpec>): unknown {
  const snapshot: unknown = load();
  setVips(snapshot, [
    { key: "a", name: "First VIP", rank: 72, points: 55.52, pmr: 344, ...vip },
  ]);
  return snapshot;
}

/** A VIP level with the cash line, among standings rows at these points. */
function level(others: number[], fieldSize?: number) {
  const snapshot: unknown = withVip({ delta: 0, points: 55.52 });
  Object.assign(contestOf(snapshot), {
    live_metrics: { cash_line: { points_cutoff: 55.52, rank_cutoff: 500 } },
    standings: [55.52, ...others].map((points, index) => ({
      entry_key: index === 0 ? "a" : `other-${index}`,
      username: `rider ${index}`,
      rank: index + 1,
      points,
    })),
    ...(fieldSize === undefined ? {} : { max_entries: fieldSize }),
  });
  return snapshot;
}

describe("VIP panel: live", () => {
  it("says not cashing in words and symbol, with the margin, points and rank", async () => {
    const snapshot: unknown = load();
    await renderLive(snapshot, vipView(snapshot, EMPIRE));

    expect(status()).toHaveTextContent("Not cashing");
    expect(
      within(position()).getByTestId("mood-not-cashing"),
    ).toBeInTheDocument();
    expect(within(position()).getByText("−0.30")).toBeInTheDocument();
    expect(within(position()).getByText("30.94")).toBeInTheDocument();
    expect(position()).toHaveTextContent("points short of cash#511 of 1,136");
    expect(position()).toHaveClass("bg-panel-non-cashing");
  });

  it("says cashing, with the margin above the line", async () => {
    await renderLive(withVip({ delta: 2.52 }), VIPS);

    expect(status()).toHaveTextContent("Cashing");
    expect(within(position()).getByTestId("mood-cashing")).toBeInTheDocument();
    expect(within(position()).getByText("+2.52")).toBeInTheDocument();
    expect(position()).toHaveTextContent("points clear of cash");
    expect(position()).toHaveClass("bg-panel-cashing");
  });

  it("works the margin out from the cash line when the feed gives no distance", async () => {
    const snapshot: unknown = withVip({ points: 33.22 });
    await renderLive(snapshot, VIPS);

    expect(within(position()).getByText("+1.98")).toBeInTheDocument();
    expect(status()).toHaveTextContent("Cashing");
  });

  it("takes its mood from the margin, in the panel and the rail alike", async () => {
    await renderLive(withVip({ delta: 2.52 }), VIPS);

    const row = within(rail()).getByRole("link", { name: /First VIP/ });
    expect(within(row).getByText("+2.52")).toHaveClass("text-cashing");
  });

  it("says on the line, with how many others are level", async () => {
    await renderLive(level([60, 55.52, 55.52, 40]), VIPS);

    expect(status()).toHaveTextContent("Cashing");
    expect(within(position()).getByText("On the line")).toBeInTheDocument();
    expect(position()).toHaveTextContent("Level with 2 others");
  });

  it('says "Level" in the rail, never "+0"', async () => {
    await renderLive(level([40]), VIPS);

    const row = within(rail()).getByRole("link", { name: /First VIP/ });
    expect(within(row).getByText("Level")).toHaveClass("text-cash-line");
    expect(row).not.toHaveTextContent("+0");
  });

  it('says "Level" on the phone\'s tab, and "On the line" in the panel', async () => {
    stubPhone();
    await renderLive(level([40]), VIPS);

    expect(within(chips()).getByText("Level")).toHaveClass("text-cash-line");
    expect(within(position()).getByText("On the line")).toBeInTheDocument();
  });

  it("names the VIP once on a phone, beside the status", async () => {
    stubPhone();
    await renderLive(withVip({ delta: -1 }), VIPS);

    const name = within(position()).getByRole("heading", { name: "First VIP" });
    expect(name).not.toHaveClass("max-md:sr-only");
    expect(name).toHaveClass("max-md:text-right", "break-words");
    expect(name.parentElement).toContainElement(status());
    expect(within(position()).getAllByText("First VIP")).toHaveLength(1);
  });

  it.each([
    ["one other", [55.52, 40], undefined, "Level with 1 other#"],
    [
      "a tie running past the standings",
      [55.52],
      500,
      "Level with at least 1 other#",
    ],
    ["nobody else", [60, 40], undefined, "No one else level"],
    ["no sight below the line", [60], 500, "level with the cash line"],
  ])("words the level count for %s", async (_, others, field, text) => {
    await renderLive(level(others, field), VIPS);

    expect(position()).toHaveTextContent(text);
  });

  it("shows the projection, PMR out of the lineup's minutes and average ownership", async () => {
    const snapshot: unknown = load();
    setPlayers(snapshot, [
      { name: "Ann", ownership_pct: 60, rt_projection: 20 },
      { name: "Bo", ownership_pct: 44, rt_projection: 10 },
    ]);
    setVips(snapshot, [
      {
        key: "a",
        name: "First VIP",
        players: ["Ann", "Bo"],
        pmr: 88.5,
        lineupOwn: 104,
      },
    ]);
    await renderLive(snapshot, VIPS);

    expect(stat("Projection").getByText("30.00")).toBeInTheDocument();
    expect(stat("Projection").queryByText(/players/)).not.toBeInTheDocument();
    expect(stat("PMR").getByText("88.5")).toBeInTheDocument();
    expect(stat("PMR").getByText("of 120")).toBeInTheDocument();
    expect(stat("Average own").getByText("52.0%")).toBeInTheDocument();
    expect(stat("Average own").getByText("chalky")).toBeInTheDocument();
  });

  it("does not count a player without a projection, even with nothing locked", async () => {
    // As a Showdown Captain, who carries no `rt_projection`.
    const snapshot: unknown = load();
    setPlayers(snapshot, [
      { name: "Cap", rt_projection: null },
      { name: "Bo", rt_projection: 10 },
    ]);
    setVips(snapshot, [
      { key: "a", name: "First VIP", players: ["Cap", "Bo"] },
    ]);
    await renderLive(snapshot, VIPS);

    expect(stat("Projection").getByText("1 of 2 players")).toBeInTheDocument();
  });

  it("shows missing figures as unavailable, never zero", async () => {
    await renderLive(withVip({ delta: 1, pmr: undefined }), VIPS);

    expect(stat("Projection").getByText("—")).toBeInTheDocument();
    expect(stat("Projection").getByText("no lineup")).toBeInTheDocument();
    expect(stat("PMR").getByText("—")).toBeInTheDocument();
    expect(stat("PMR").getByText("not in feed")).toBeInTheDocument();
    expect(stat("Average own").getByText("—")).toBeInTheDocument();
  });
});

describe("VIP panel: final", () => {
  it("says how it ended and how far off first, in place of projection", async () => {
    const snapshot: unknown = withVip({ delta: -3, points: 100, pmr: 0 });
    Object.assign(contestOf(snapshot), {
      state: "completed",
      standings: [{ entry_key: "w", points: 118.64, rank: 1 }],
    });
    await renderLive(snapshot, VIPS);

    expect(status()).toHaveTextContent("Final, missed the cash");
    expect(stat("To first").getByText("18.64")).toBeInTheDocument();
    expect(stat("To first").getByText("points")).toBeInTheDocument();
    expect(stat("PMR").getByText("all final")).toBeInTheDocument();
    expect(
      screen.queryByRole("group", { name: "Projection" }),
    ).not.toBeInTheDocument();
  });

  it("says first place for the leader", async () => {
    const snapshot: unknown = withVip({ delta: 30, points: 130 });
    Object.assign(contestOf(snapshot), {
      state: "completed",
      standings: [{ entry_key: "a", points: 130, rank: 1 }],
    });
    await renderLive(snapshot, VIPS);

    expect(status()).toHaveTextContent("Final, cashed");
    expect(stat("To first").getByText("0.00")).toBeInTheDocument();
    expect(stat("To first").getByText("first place")).toBeInTheDocument();
  });
});

describe("VIP panel: before the start", () => {
  const START = "2026-10-04T17:00:00Z";

  /** A full 367-entry contest not yet started; `standings: false` leaves no entries to count. */
  function upcoming(now: string, { standings = true } = {}): unknown {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse(now));
    const snapshot: unknown = load();
    Object.assign(contestOf(snapshot), {
      state: "upcoming",
      start_time: START,
      max_entries: 367,
      positions_paid: 72,
      entry_fee_cents: 2500,
      prize_pool_cents: 828000,
      standings: standings
        ? Array.from({ length: 367 }, (_, index) => ({
            entry_key: `e${index}`,
          }))
        : undefined,
    });
    return snapshot;
  }

  const kickoff = new Date(START).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  it("counts down to a kickoff for soccer, as for football", async () => {
    const snapshot = upcoming("2026-10-04T16:18:00Z") as {
      sports: Record<string, unknown>;
    };
    snapshot.sports.soc = snapshot.sports.nfl;
    await renderLive(snapshot, "/live/soc?view=vips");

    expect(
      within(position()).getByText("first kickoff, in 42 minutes"),
    ).toBeInTheDocument();
  });

  it.each([
    ["2026-10-04T16:18:00Z", "first kickoff, in 42 minutes"],
    ["2026-10-04T16:00:00Z", "first kickoff, in 1 hour"],
    ["2026-10-01T16:00:00Z", "first kickoff, in 3 days"],
    ["2026-10-04T17:00:01Z", "first kickoff"],
  ])("counts down from now (%s)", async (now, sub) => {
    await renderLive(upcoming(now), VIPS);

    expect(status()).toHaveTextContent("Not started");
    expect(within(position()).getByText(kickoff)).toBeInTheDocument();
    expect(within(position()).getByText(sub)).toBeInTheDocument();
    expect(position()).toHaveClass("bg-panel-neutral");
    expect(
      screen.queryByRole("img", { name: /cash line/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/meter unavailable/i)).not.toBeInTheDocument();
  });

  it("shows the contest's entries, paid places and fee", async () => {
    await renderLive(upcoming("2026-10-04T16:00:00Z"), VIPS);

    expect(stat("Entries").getByText("367")).toBeInTheDocument();
    expect(stat("Entries").getByText("contest full")).toBeInTheDocument();
    expect(stat("Paid").getByText("72")).toBeInTheDocument();
    expect(stat("Paid").getByText("top 20%")).toBeInTheDocument();
    expect(stat("Entry").getByText("$25")).toBeInTheDocument();
    expect(stat("Entry").getByText("$8,280 in prizes")).toBeInTheDocument();
  });

  it("says the share is only if full when the feed has no entries to count", async () => {
    await renderLive(
      upcoming("2026-10-04T16:00:00Z", { standings: false }),
      VIPS,
    );

    expect(stat("Entries").getByText("max entries")).toBeInTheDocument();
    expect(stat("Paid").getByText("top 20% if full")).toBeInTheDocument();
  });

  it.each([
    ["of a full contest", 367, "top 20% if full"],
    ["not at all when even a full contest is smaller", 50, null],
  ])(
    "gives the share %s while paid places exceed entries",
    async (_, max, share) => {
      const snapshot: unknown = upcoming("2026-10-04T16:00:00Z");
      Object.assign(contestOf(snapshot), {
        max_entries: max,
        standings: [{ entry_key: "e0" }],
      });
      await renderLive(snapshot, VIPS);

      expect(stat("Paid").getByText("72")).toBeInTheDocument();
      expect(stat("Paid").queryByText(/top/)?.textContent ?? null).toBe(share);
    },
  );

  it("says Entered on the phone's tabs", async () => {
    stubPhone();
    await renderLive(upcoming("2026-10-04T16:00:00Z"), VIPS);

    expect(within(chips()).getAllByText("Entered").length).toBeGreaterThan(0);
  });
});

describe("VIP panel: missing score or cash line", () => {
  it("says the feed has no score", async () => {
    stubPhone();
    await renderLive(withVip({ points: undefined, rank: undefined }), VIPS);

    expect(status()).toHaveTextContent("Not in the standings");
    expect(within(position()).getByText("No score")).toBeInTheDocument();
    expect(position()).toHaveTextContent(
      "the feed has no score for this entry",
    );
    expect(within(chips()).getByText("No score")).toBeInTheDocument();
    expect(position()).toHaveClass("bg-panel-neutral");
  });

  it("leads with rank when the feed has no cash line", async () => {
    const snapshot: unknown = withVip({});
    Object.assign(contestOf(snapshot), {
      live_metrics: {},
      state: "completed",
    });
    await renderLive(snapshot, VIPS);

    expect(status()).toHaveTextContent("Final, no cash line in the feed");
    expect(within(position()).getByText("#72")).toBeInTheDocument();
    expect(position()).toHaveTextContent("of 1,136 entriespoints");
    expect(screen.getByRole("img")).toHaveAccessibleName(/no cash line/);
  });
});

describe("VIP panel: golf", () => {
  it("shows distance to first, holes left and average ownership", async () => {
    const snapshot: unknown = load();
    const golfer = (name: string, thru: string | null) => ({
      name,
      ownership_pct: 17.8,
      live_golf: { thru, position: "T4" },
    });
    setPlayers(
      snapshot,
      [golfer("Ann", "F"), golfer("Bo", "5"), { name: "Cy" }],
      "golf",
    );
    setVips(
      snapshot,
      [
        {
          key: "a",
          name: "First VIP",
          players: ["Ann", "Bo", "Cy"],
          points: 50,
        },
      ],
      "golf",
    );
    await renderLive(snapshot, "/live/golf?view=vips");

    expect(screen.getByRole("group", { name: "To first" })).toBeInTheDocument();
    expect(stat("Holes left").getByText("13")).toBeInTheDocument();
    expect(stat("Holes left").getByText("today, 2 of 3")).toBeInTheDocument();
  });
});
