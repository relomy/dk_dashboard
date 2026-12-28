import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { contestOf, load } from "./liveHarness";
import { endedReplay, liveReplay } from "./replayLiveKit";
import { renderShifts, stubFeed } from "./shiftsRouteTestKit";

const nflContest = (snapshot: unknown) =>
  contestOf(snapshot, "nfl") as { state: string; contest_id: string };

/** The Shifts page over a contest in `state`, with `replay` as the contest's file. */
function open(replay?: () => unknown, state = "live") {
  const snapshot: unknown = load();
  nflContest(snapshot).state = state;
  return renderShifts(stubFeed([]), undefined, 200, "/shifts/nfl", {
    snapshot,
    replay,
  });
}

const replayLink = (name: string) => screen.findByRole("link", { name });
const contestId = () => nflContest(load()).contest_id;

/** Waits until the replay file has been asked for and answered. */
async function asked() {
  const calls = () =>
    vi
      .mocked(fetch)
      .mock.calls.filter(([input]) => String(input).includes("/api/replay"));
  await vi.waitFor(() => expect(calls().length).toBeGreaterThan(0));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("the Shifts header's way into the replay", () => {
  it("reads Contest so far while the contest runs", async () => {
    await open(liveReplay);
    const link = await replayLink("Contest so far");
    expect(link.getAttribute("href")).toBe(
      `/my-contests/${contestId()}/replay`,
    );
    expect(screen.queryByRole("link", { name: "Replay" })).toBeNull();
  });

  it("reads Replay once the file has seen the contest end", async () => {
    await open(endedReplay);
    expect(await replayLink("Replay")).toBeInTheDocument();
  });

  it("reads Replay for a completed contest whose file never saw the end", async () => {
    await open(liveReplay, "completed");
    expect(await replayLink("Replay")).toBeInTheDocument();
  });

  it.each([
    ["there is no file", undefined],
    ["the file has no VIPs", () => ({ ...liveReplay(), vips: [] })],
    ["the file does not read", () => ({})],
  ])("is not there when %s", async (_, replay) => {
    await open(replay);
    await asked();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
