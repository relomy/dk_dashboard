import { screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { EMPIRE, stat, vipView } from "./liveVipTestKit";
import { contestOf, load, renderLive } from "./liveHarness";

it("shows PMR while the contest is in progress", async () => {
  const snapshot = load();
  await renderLive(snapshot, vipView(snapshot, EMPIRE));

  expect(stat("PMR").getByText("360.0")).toBeInTheDocument();
});

it("hides PMR once the contest is final", async () => {
  const snapshot = load();
  contestOf(snapshot).state = "completed";
  await renderLive(snapshot, vipView(snapshot, EMPIRE));

  expect(stat("Lineup own").getByText("62.25% avg")).toBeInTheDocument();
  expect(screen.queryByRole("group", { name: "PMR" })).not.toBeInTheDocument();
});
