import { describe, expect, it } from "vitest";
import { load, renderLive, setPlayers, setVips } from "./liveHarness";
import { VIPS, stat } from "./liveVipTestKit";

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

    expect(sub("Points", "proj 30.00")).toBeInTheDocument();
    expect(sub("Lineup own", "balanced")).toBeInTheDocument();
    expect(stat("Lineup own").getByText("25% avg")).toBeInTheDocument();
  });

  it("averages over the known slots and says how many players each figure covers", async () => {
    await renderLive(
      slate([revealed("Ann"), revealed("Bo"), locked], 101),
      VIPS,
    );

    expect(stat("Lineup own").getByText("50.5% avg")).toBeInTheDocument();
    expect(sub("Lineup own", "chalky · 2 of 3 players")).toBeInTheDocument();
    expect(sub("Points", "proj 30.00 · 2 of 3 players")).toBeInTheDocument();
  });

  it("leaves a revealed player without ownership out of the average", async () => {
    const cy = { name: "Cy", ownership_pct: null, rt_projection: 5 };
    await renderLive(
      slate([revealed("Ann"), revealed("Cy"), locked], 30, { players: [cy] }),
      VIPS,
    );

    expect(stat("Lineup own").getByText("30% avg")).toBeInTheDocument();
    expect(sub("Lineup own", "balanced · 1 of 3 players")).toBeInTheDocument();
    expect(sub("Points", "proj 25.00 · 2 of 3 players")).toBeInTheDocument();
  });

  it("divides by the known slots without a label when nothing is locked", async () => {
    const cy = { name: "Cy", ownership_pct: null };
    await renderLive(
      slate([revealed("Ann"), revealed("Cy")], 30, { players: [cy] }),
      VIPS,
    );

    expect(stat("Lineup own").getByText("30% avg")).toBeInTheDocument();
    expect(sub("Lineup own", "balanced")).toBeInTheDocument();
  });

  it("shows ownership as unavailable, never 0%, when every slot is locked", async () => {
    await renderLive(slate([locked, locked], 0), VIPS);

    expect(stat("Lineup own").getByText("—")).toBeInTheDocument();
    expect(sub("Lineup own", "unavailable")).toBeInTheDocument();
    expect(stat("Points").queryByText(/proj/)).not.toBeInTheDocument();
  });
});
