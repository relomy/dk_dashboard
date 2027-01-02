import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderLive, type Json } from "./liveHarness";
import liveCardSnapshot from "../../public/mock/snapshots/live-mock-nfl-live-card.json";

/* oxlint-disable typescript/no-explicit-any, typescript/no-unsafe-member-access, typescript/no-unsafe-assignment -- The fixture is renamed to another sport key. */
function slate(key: string): Json {
  const snapshot: Json = structuredClone(liveCardSnapshot);
  snapshot.sports = { [key]: snapshot.sports.nfl };
  return snapshot;
}
/* oxlint-enable typescript/no-explicit-any, typescript/no-unsafe-member-access, typescript/no-unsafe-assignment */

describe.each([
  ["nflearly", "NFL Early"],
  ["nflafternoon", "NFL Afternoon"],
])("the %s slate", (key, name) => {
  it("reads by name in the page title, with its lineup's game clock", async () => {
    await renderLive(slate(key), `/live/${key}?view=vips&vip=e08`, name);

    expect(
      screen.getByRole("heading", { level: 1, name: `Live: ${name}` }),
    ).toBeInTheDocument();
    expect(document.body).toHaveTextContent("4m");
  });
});
