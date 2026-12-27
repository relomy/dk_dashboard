import { expect, it } from "vitest";
import { contestOf, load, renderLive } from "./liveHarness";
import { BIG, TRAINS, setTrains } from "./liveTrainTestKit";
import { position, status } from "./livePanelTestKit";

// The panel leading a Train, in the states the captured slate (every train below the line) lacks. The
// cash line there is 31.239998 points.

/** One train of 19 on these points, in a contest of this state. */
function withTrain(points: number, state = "live"): unknown {
  const snapshot: unknown = load();
  setTrains(snapshot, [{ ...BIG, points }]);
  Object.assign(contestOf(snapshot), { state });
  return snapshot;
}

it.each([
  [38.82, "live", "Cashing, 7.58 clear", "bg-panel-cashing"],
  [31.24, "live", "Cashing, on the line", "bg-panel-cashing"],
  [38.82, "completed", "Final, cashed, 7.58 clear", "bg-panel-cashing"],
  [
    25.52,
    "completed",
    "Final, missed the cash, 5.72 short",
    "bg-panel-non-cashing",
  ],
  [31.24, "completed", "Final, cashed, on the line", "bg-panel-cashing"],
  [38.82, "upcoming", "Not started", "bg-panel-neutral"],
])(
  "says %s points in a %s contest as %s",
  async (points, state, words, tint) => {
    await renderLive(withTrain(points, state), TRAINS);

    expect(status()).toHaveTextContent(words);
    expect(position()).toHaveClass(tint);
  },
);

it("leads with the size when the feed has no cash line", async () => {
  const snapshot = withTrain(38.82);
  Object.assign(contestOf(snapshot), { live_metrics: {} });
  await renderLive(snapshot, TRAINS);

  expect(status()).toHaveTextContent("No cash line in the feed");
  expect(position()).toHaveTextContent("×19");
  expect(position()).toHaveClass("bg-panel-neutral");
});
