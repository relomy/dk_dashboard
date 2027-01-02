import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { INSIDE, nflModel } from "../lib/__tests__/shiftsTestKit";
import {
  NAME,
  recordedFeed,
  renameLineups,
  renderShifts,
} from "./shiftsRouteTestKit";
import { load } from "./liveHarness";

const ENTRIES = {
  [NAME.empire]: "dana (1/2)",
  [NAME.cubbies]: "Dana (2/2)",
};

const model = (changes: Parameters<typeof nflModel>[0] = {}) =>
  nflModel(changes, (snapshot) => renameLineups(snapshot, ENTRIES));

const rows = () =>
  within(screen.getByRole("list", { name: "VIPs" })).getAllByRole("button");

describe('"You" with two entries', () => {
  it("keeps DraftKings' number on each, with the username's initials", async () => {
    // The page names VIPs from its own snapshot, not from the builds the feed recorded.
    const snapshot: unknown = load();
    renameLineups(snapshot, ENTRIES);
    await renderShifts(
      recordedFeed(model(), model({ [NAME.empire]: INSIDE })),
      "DANA",
      200,
      "/shifts/nfl",
      { snapshot },
    );
    // The username arrives after the page does.
    await screen.findAllByText("You (1/2)");
    const [first, second] = ["You (1/2)", "You (2/2)"].map((you) =>
      rows().find((row) =>
        row.getAttribute("aria-label")?.startsWith(`${you}. `),
      )!,
    );
    for (const row of [first, second]) {
      expect(within(row).getByText("DA")).toBeInTheDocument();
      expect(within(row).queryByText("YO")).toBeNull();
    }
    expect(first).toHaveTextContent("You (1/2)");
    expect(second).toHaveTextContent("You (2/2)");
    expect(screen.queryByText(/dana/i)).toBeNull();
  });
});
