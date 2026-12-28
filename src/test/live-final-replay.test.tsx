import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import crowd from "../../public/mock/snapshots/live-mock-crowd.json";
import CommandCenter from "../components/live/CommandCenter";
import { asSupportedSnapshot } from "../lib/__tests__/supportedSnapshot";
import { buildLiveModel } from "../lib/liveModel";
import { json, settled } from "./myContestsTestKit";
import { endedReplay } from "./replayLiveKit";

afterEach(() => {
  vi.unstubAllGlobals();
});

async function open(reply: () => Response, state = "completed") {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
    String(input).includes("/api/replay") ? reply() : json({}, 404),
  );
  vi.stubGlobal("fetch", fetchMock);
  const snapshot = structuredClone(crowd);
  snapshot.sports.nfl.contests[0]!.state = state;
  const result = buildLiveModel(asSupportedSnapshot(snapshot), "nfl");
  if (result.kind !== "ready") throw new Error("Not renderable");
  const client = new QueryClient();
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <CommandCenter model={result.model} title="Live: NFL" />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  await settled(client);
  return fetchMock.mock.calls.filter(([input]) =>
    String(input).includes("/api/replay"),
  );
}

const link = () => screen.queryByRole("link", { name: "Replay" });
const file =
  (change: Record<string, unknown> = {}) =>
  () =>
    json({ ...endedReplay(), ...change });

describe("the Final row's way into the replay", () => {
  it.each([
    ["the finished file", { live: false }],
    ["the live file, before the finished one is published", {}],
  ])("links to it with %s", async (_, change) => {
    await open(file(change));

    const row = screen.getByRole("group", { name: "Contest state" });
    expect(within(row).getByRole("link", { name: "Replay" })).toHaveAttribute(
      "href",
      "/my-contests/300400/replay?from=live",
    );
  });

  it.each([
    [
      "there is no file",
      () => json({ error: { code: "replay_not_found", message: "none" } }, 404),
    ],
    [
      "the request fails",
      () => json({ error: { code: "boom", message: "boom" } }, 500),
    ],
    ["the file has no VIPs", file({ vips: [] })],
  ])("has none when %s", async (_, reply) => {
    expect(await open(reply)).toHaveLength(1);
    expect(link()).not.toBeInTheDocument();
  });

  it.each(["live", "cancelled"])("has none while %s", async (state) => {
    await open(file({ live: false }), state);

    expect(link()).not.toBeInTheDocument();
  });
});
