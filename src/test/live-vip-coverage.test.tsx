import { describe, expect, it } from "vitest";
import { load, renderLive, setPlayers, setVips } from "./liveHarness";
import { EMPIRE, VIPS, ownershipRow, stat, vipView } from "./liveVipTestKit";

// What the average ownership and the projection cover when a lineup has slots they can't count. The
// slates are hand-built: every captured VIP has locked slots, none with a projection.

const locked = { slot: "FLEX", player_name: "LOCKED 🔒", is_locked: true };
const revealed = (player_name: string) => ({ slot: "FLEX", player_name });

/** One VIP on "Ann" (30% owned, 20 projected) and "Bo" (10%, 10), plus any `liveRows` given. */
function slate(
  liveRows: object[],
  lineupOwn: number,
  { players = [], partial }: { players?: object[]; partial?: boolean } = {},
): unknown {
  const snapshot: unknown = load();
  setPlayers(snapshot, [
    { name: "Ann", ownership_pct: 30, rt_projection: 20 },
    { name: "Bo", ownership_pct: 10, rt_projection: 10 },
    ...players,
  ]);
  setVips(snapshot, [
    { key: "a", name: "First VIP", liveRows, lineupOwn, partial },
  ]);
  return snapshot;
}

/** The text under a stat's headline value, whole. */
const sub = (label: string, text: string) =>
  stat(label).getByText(text, { exact: true });

describe("VIP lineup coverage", () => {
  it("leaves both figures unlabelled when every slot is revealed, even on a partial row", async () => {
    await renderLive(
      slate([revealed("Ann"), revealed("Bo")], 50, { partial: true }),
      VIPS,
    );

    expect(stat("Projection").getByText("30.00")).toBeInTheDocument();
    expect(sub("Average own", "balanced")).toBeInTheDocument();
    expect(stat("Average own").getByText("25.0%")).toBeInTheDocument();
  });

  it("averages over the known slots and says how many players each figure covers", async () => {
    await renderLive(
      slate([revealed("Ann"), revealed("Bo"), locked], 101),
      VIPS,
    );

    expect(stat("Average own").getByText("50.5%")).toBeInTheDocument();
    expect(sub("Average own", "chalky, 2 of 3")).toBeInTheDocument();
    expect(sub("Projection", "2 of 3 players")).toBeInTheDocument();
  });

  it("leaves a revealed player without ownership out of the average", async () => {
    const cy = { name: "Cy", ownership_pct: null, rt_projection: 5 };
    await renderLive(
      slate([revealed("Ann"), revealed("Cy"), locked], 30, { players: [cy] }),
      VIPS,
    );

    expect(stat("Average own").getByText("30.0%")).toBeInTheDocument();
    expect(sub("Average own", "balanced, 1 of 3")).toBeInTheDocument();
    expect(sub("Projection", "2 of 3 players")).toBeInTheDocument();
  });

  it("says the coverage of a partial average even when nothing is locked", async () => {
    const cy = { name: "Cy", ownership_pct: null };
    await renderLive(
      slate([revealed("Ann"), revealed("Cy")], 30, { players: [cy] }),
      VIPS,
    );

    expect(stat("Average own").getByText("30.0%")).toBeInTheDocument();
    expect(sub("Average own", "balanced, 1 of 2")).toBeInTheDocument();
  });

  it("shows ownership as unavailable, never 0%, when every slot is locked", async () => {
    await renderLive(slate([locked, locked], 0), VIPS);

    expect(stat("Average own").getByText("—")).toBeInTheDocument();
    expect(sub("Average own", "not in feed")).toBeInTheDocument();
    expect(stat("Projection").getByText("—")).toBeInTheDocument();
  });
});

describe("average ownership from the producer summary", () => {
  it.each([
    [373.51, "62.3%", "chalky, 6 of 9"],
    [100, "16.7%", "contrarian, 6 of 9"],
  ])("averages %s over the revealed players", async (total, average, hint) => {
    const snapshot: unknown = load();
    Object.assign(ownershipRow(snapshot, EMPIRE), {
      total_ownership_pct: total,
    });
    await renderLive(snapshot, vipView(snapshot, EMPIRE));

    expect(stat("Average own").getByText(average)).toBeInTheDocument();
    expect(sub("Average own", hint)).toBeInTheDocument();
  });
});
