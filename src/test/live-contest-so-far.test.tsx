import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import crowd from "../../public/mock/snapshots/live-mock-crowd.json";
import { VipView } from "../components/live/VipView";
import { asSupportedSnapshot } from "../lib/__tests__/supportedSnapshot";
import { buildLiveModel } from "../lib/liveModel";
import { json } from "./myContestsTestKit";
import {
  after,
  clockAfter,
  liveReplay,
  MINUTE,
  updatesAgo,
  type LiveFile,
} from "./replayLiveKit";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function open(
  reply: () => Response,
  { age = 2 * MINUTE, state = "live", vip = 1 } = {},
) {
  clockAfter(liveReplay(), age);
  const fetchMock = vi.fn(async () => reply());
  vi.stubGlobal("fetch", fetchMock);
  const snapshot = structuredClone(crowd);
  snapshot.sports.nfl.contests[0]!.state = state;
  const result = buildLiveModel(asSupportedSnapshot(snapshot), "nfl");
  if (result.kind !== "ready") throw new Error("Not renderable");
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <VipView
          model={result.model}
          vip={result.model.vips[vip]!}
          tabbed={false}
          trainHref={() => ""}
          vipHref={() => ""}
        />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  return fetchMock;
}

const row = () => screen.queryByRole("link", { name: "The contest so far" });
const none = () =>
  json({ error: { code: "replay_not_found", message: "none" } }, 404);
const file =
  (change: Partial<LiveFile> = {}) =>
  () =>
    json({ ...liveReplay(), ...change });

describe("the way in from Live", () => {
  it("opens the replay on the focused VIP while the contest runs", async () => {
    open(file());
    await after(0);

    expect(row()).toHaveAttribute(
      "href",
      "/my-contests/300400/replay?vip=c95&from=live",
    );
    expect(row()!.querySelector("path")!.getAttribute("d")).toMatch(/^M0\.0 /);
  });

  it.each([
    ["there is no file", none, {}],
    ["updates have stopped", file(), { age: 20 * MINUTE }],
    ["the contest has ended", file({ ends_final: true }), {}],
    ["the file is a finished replay", file({ live: false }), {}],
  ])("is absent when %s", async (_, reply, options) => {
    open(reply, options);
    await after(0);

    expect(row()).not.toBeInTheDocument();
  });

  it("asks for nothing once the contest is over", async () => {
    const fetchMock = open(file(), { state: "completed" });
    await after(0);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(row()).not.toBeInTheDocument();
  });

  it("comes back after a gap of over an hour", async () => {
    let back = false;
    // Thirty five-minute updates short: two and a half hours old.
    const stale = updatesAgo(liveReplay(), 30);
    open(() => json(back ? liveReplay() : stale));
    await after(0);
    expect(row()).not.toBeInTheDocument();

    back = true;
    await after(5 * MINUTE);

    expect(row()).toBeInTheDocument();
  });

  it("stops asking once it has a finished file", async () => {
    const fetchMock = open(file({ live: false }));
    await after(0);
    await after(30 * MINUTE);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("appears once the file does", async () => {
    let published = false;
    open(() => (published ? file()() : none()));
    await after(0);
    expect(row()).not.toBeInTheDocument();

    published = true;
    await after(5 * MINUTE);

    expect(row()).toBeInTheDocument();
  });
});
