import { within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { renderLive, stubPhone } from "./liveHarness";
import {
  ALPHA,
  BRAVO,
  DELTA,
  VIPS,
  groups,
  headline,
  panel,
  slate,
  slider,
  tap,
} from "./playerStripKit";

// What the strip may claim of the VIPs: every one, yours, or only what their lineups show.

beforeEach(() => stubPhone());

describe("phone Players strip VIP wording", () => {
  it("says only what is shown while a lineup spot is hidden", async () => {
    await renderLive(
      slate({
        vips: [
          { name: "sample_a", players: ["Alpha", "Bravo"], locked: true },
          { name: "sample_b", players: ["Alpha"], locked: true },
        ],
      }),
    );

    expect(headline()).toHaveTextContent(
      "Biggest threat, Charlie, 40% owned, 4.0 pts, not showing on any VIP",
    );
    expect(
      within(panel()).getByRole("button", {
        name: "2 not showing on any VIP",
      }),
    ).toHaveTextContent("2not showing");
    tap(BRAVO);
    expect(headline()).toHaveTextContent("Showing on 1 of 2 VIPs");
  });

  it("makes two groups for one VIP, and hides an empty one", async () => {
    await renderLive(slate({ vips: [VIPS[0]!] }));
    expect(groups().map((button) => button.textContent)).toEqual([
      "2on your VIP",
      "2on no VIP",
    ]);
  });

  it("rests on a held player when no one is left unheld", async () => {
    await renderLive(
      slate({
        vips: [
          { name: "sample_a", players: ["Alpha", "Bravo", "Charlie", "Delta"] },
        ],
      }),
    );

    expect(groups()).toHaveLength(1);
    expect(headline()).toHaveTextContent(
      "Most popular, Alpha, 90% owned, on your VIP",
    );
  });

  const groupText = () => groups().map((button) => button.textContent);
  const missing = (name: string) => ({ name, players: [] });

  it("claims neither every VIP nor yours with one of three lineups", async () => {
    await renderLive(
      slate({ vips: [VIPS[0], missing("sample_b"), missing("sample_c")] }),
    );

    expect(groupText()).toEqual(["2on some VIPs", "2not showing"]);
    tap(ALPHA);
    expect(headline()).toHaveTextContent("Showing on 1 of 3 VIPs");
  });

  it("claims no player for every VIP with two of three lineups", async () => {
    await renderLive(slate({ vips: [...VIPS, missing("sample_c")] }));

    expect(groupText()).toEqual(["2on some VIPs", "2not showing"]);
    expect(headline()).toHaveTextContent(
      "Biggest threat, Charlie, 40% owned, 4.0 pts, not showing on any VIP",
    );
    tap(ALPHA);
    expect(headline()).toHaveTextContent("Showing on 2 of 3 VIPs");
    expect(slider()).toHaveAttribute(
      "aria-valuetext",
      "Alpha, 90% owned, 10.0 pts, Showing on 2 of 3 VIPs",
    );
  });

  it("speaks of a missing lineup in the past once the contest is over", async () => {
    const snapshot = slate({ vips: [...VIPS, missing("sample_c")] });
    snapshot.sports.nfl.contests[0].state = "completed";
    await renderLive(snapshot);

    expect(headline()).toHaveTextContent(
      "Biggest miss, Charlie, 40% owned, 4.0 pts, not shown on any VIP",
    );
    expect(groups().at(-1)).toHaveTextContent("2not shown");
    expect(groups().at(-1)).toHaveAccessibleName("2 not shown on any VIP");
    tap(ALPHA);
    expect(headline()).toHaveTextContent("Showed on 2 of 3 VIPs");
    tap(DELTA);
    expect(headline()).toHaveTextContent("No VIP showed this player");
  });

  it("keeps the earlier panel when no VIP has a lineup", async () => {
    await renderLive(slate({ vips: [{ name: "sample_a", players: [] }] }));

    expect(within(panel()).queryByRole("slider")).toBeNull();
  });
});
