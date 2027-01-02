import { fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import missSnapshot from "../../public/mock/snapshots/live-mock-nfl-biggest-miss.json";
import { renderLive, stubPhone } from "./liveHarness";
import {
  ALPHA,
  type Options,
  VIPS,
  group,
  headline,
  slate,
  slider,
  stillToPlay,
  tap,
} from "./playerStripKit";

// Which player the phone's headline names, and what it says of them.

beforeEach(() => stubPhone());

/** Charlie (40%, 4.0 pts) and Delta (20%) are on no VIP; `finished` completes the contest. */
async function show(options: Options = {}, finished = false) {
  const snapshot = slate(options);
  if (finished) snapshot.sports.nfl.contests[0]!.state = "completed";
  await renderLive(snapshot);
}

const locked = VIPS.map((vip) => ({ ...vip, locked: true }));

const says = (text: string) => expect(headline()?.textContent).toBe(text);

describe("phone Players strip headline", () => {
  it.each([
    [
      "live",
      {},
      false,
      "Biggest threat, Charlie, 40% owned, 4.0 pts, on no VIP",
    ],
    [
      "live with a spot hidden",
      { vips: locked },
      false,
      "Biggest threat, Charlie, 40% owned, 4.0 pts, not showing on any VIP",
    ],
    [
      "finished",
      {},
      true,
      "Biggest miss, Charlie, 40% owned, 4.0 pts, on no VIP",
    ],
    [
      "finished with a lineup missing",
      { vips: [...VIPS, { name: "sample_c", players: [] }] },
      true,
      "Biggest miss, Charlie, 40% owned, 4.0 pts, not shown on any VIP",
    ],
  ])("names the biggest threat, %s", async (_, options, finished, text) => {
    await show(options, finished);
    says(text);
    expect(slider()).toHaveAttribute("aria-valuetext", text);
  });

  it("passes over a popular player with no points for one who has scored", async () => {
    await show({ points: [10, 5, 0, 2] });
    says("Biggest threat, Delta, 20% owned, 2.0 pts, on no VIP");
  });

  it("weighs ownership against points", async () => {
    await show({ points: [10, 5, 4, 9] });
    says("Biggest threat, Delta, 20% owned, 9.0 pts, on no VIP");
  });

  it("takes the more owned of two equal threats", async () => {
    await show({ points: [10, 5, 4, 8] });
    says("Biggest threat, Charlie, 40% owned, 4.0 pts, on no VIP");
  });

  it.each([
    ["on no VIP", {}, false, "Most popular, Charlie, 40% owned, on no VIP"],
    [
      "not showing",
      { vips: locked },
      false,
      "Most popular, Charlie, 40% owned, not showing on any VIP",
    ],
    [
      "not shown",
      { vips: [locked[0]!, { ...VIPS[1]!, players: [] }] },
      true,
      "Most popular, Charlie, 40% owned, not shown on any VIP",
    ],
  ])(
    "falls back to the most owned while none has points, %s",
    async (_, options, finished, text) => {
      await show({ ...options, points: [10, 5, 0, -1] }, finished);
      says(text);
    },
  );

  it.each([
    ["on some VIPs", VIPS, "Bravo, 70% owned, on some VIPs"],
    ["on every VIP", VIPS, "Alpha, 90% owned, on every VIP"],
    ["on your VIP", [VIPS[0]!], "Alpha, 90% owned, on your VIP"],
  ])("names the most owned %s", async (label, vips, text) => {
    await show({ vips });
    group(label).click();
    await expect
      .poll(() => headline()?.textContent)
      .toBe(`Most popular, ${text}`);
  });

  it("leads with the holding while a player is read or kept", async () => {
    await show();
    tap(ALPHA);
    says("Every VIP has this player, Alpha, 90% owned, 10.0 pts");
    expect(slider()).toHaveAttribute(
      "aria-valuetext",
      "Alpha, 90% owned, 10.0 pts, Every VIP has this player",
    );
  });

  it("never rounds a trace of ownership to zero", async () => {
    await show({ own: [90, 70, 0.4, 0.2] });
    says("Biggest threat, Charlie, <1% owned, 4.0 pts, on no VIP");
  });

  it("leaves out points a player does not have yet", async () => {
    await show({
      statuses: ["Final", "Final", "FSU@MIZZ 07:30PM ET", "Final"],
    });
    says("Most popular, Charlie, 40% owned, on no VIP");
    tap(0.75);
    says("No VIP has this player, Charlie, 40% owned");
  });

  it("names the miss in the finished mock fixture", async () => {
    await renderLive(structuredClone(missSnapshot));
    says("Biggest miss, Saquon Barkley, 24% owned, 13.9 pts, on no VIP");
  });

  it("says so when none of those listed has a known ownership", async () => {
    const snapshot = slate({
      statuses: ["Final", "Final", "In-Progress", "In-Progress"],
    }) as ReturnType<typeof slate> & {
      sports: { nfl: { players: Array<Record<string, unknown>> } };
    };
    for (const player of snapshot.sports.nfl.players.slice(2))
      player.ownership_pct = null;
    await renderLive(snapshot);

    fireEvent.click(stillToPlay() as HTMLElement);

    says("No ownership to show, Clear a filter to see more");
  });
});
