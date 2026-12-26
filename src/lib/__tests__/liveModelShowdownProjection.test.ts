import { describe, expect, it } from "vitest";
import showdownGolden from "../../../contract/goldens/nba_showdown.json";
import { modelOf } from "./liveModelTestKit";

describe("Showdown projected total", () => {
  it("counts the Captain's projection at 1.5×", () => {
    const model = modelOf(structuredClone(showdownGolden), "nbashowdown");
    const vip = model.vips.find((entry) => entry.name === "captain_wemby");

    expect(vip?.projectedPoints).toBe(224.75);
  });
});
