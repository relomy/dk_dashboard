import { expect, it } from "vitest";
import { EMPIRE, stat, vipView } from "./liveVipTestKit";
import { contestOf, load, renderLive } from "./liveHarness";

it("shows PMR while the contest is in progress", async () => {
  const snapshot = load();
  await renderLive(snapshot, vipView(snapshot, EMPIRE));

  expect(stat("PMR").getByText("360")).toBeInTheDocument();
});

it("says every game is done once the contest is final", async () => {
  const snapshot = load();
  contestOf(snapshot).state = "completed";
  await renderLive(snapshot, vipView(snapshot, EMPIRE));

  expect(stat("PMR").getByText("all final")).toBeInTheDocument();
});
