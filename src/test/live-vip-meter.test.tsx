import { screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { EMPIRE, vipView } from "./liveVipTestKit";
import { load, renderLive } from "./liveHarness";

it("labels only the focused VIP's meter marker with their rank", async () => {
  const snapshot = load();
  await renderLive(snapshot, vipView(snapshot, EMPIRE));

  const meter = screen.getByRole("img", { name: /cash line/i });
  const scope = within(meter.parentElement as HTMLElement);
  expect(scope.getByText("#511")).toBeInTheDocument();
  expect(scope.queryByText("#1014")).not.toBeInTheDocument();
});
