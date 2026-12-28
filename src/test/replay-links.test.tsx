import { QueryClient } from "@tanstack/react-query";
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  contest,
  json,
  renderAt,
  settled,
  stubApi,
  type Row,
} from "./myContestsTestKit";
import { fullReplay } from "./replayRouteKit";

const entries: Row[] = [
  { name: "Friend", rank: 1, points: 200, payout_cents: 1000 },
  { name: "second", rank: 2, points: 190, payout_cents: 0 },
];

const results = {
  schema_version: 1,
  contests: [
    contest("900000001", "NFL", "Mine", "2026-12-20T17:00:00Z", entries, 1),
  ],
};

/** The My contests API, with `/api/replay` answering `reply`. */
function open(path: string, reply: () => Response) {
  stubApi({ results });
  const others = globalThis.fetch;
  const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
    String(input).includes("/api/replay?") ? reply() : others(input),
  );
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  renderAt(path, client);
  opened = client;
  return () =>
    fetchMock.mock.calls
      .map(([input]) => String(input))
      .filter((url) => url.includes("/api/replay?"));
}

const file =
  (change: Record<string, unknown> = {}) =>
  () =>
    json({ ...fullReplay(), ...change });

const link = () => screen.queryByRole("link", { name: "Replay" });
let opened: QueryClient;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the way in from a finished contest's page", () => {
  it("sits above the user's result and opens the replay", async () => {
    open("/my-contests/900000001", file());

    const found = await screen.findByRole("link", { name: "Replay" });

    expect(found).toHaveAttribute("href", "/my-contests/900000001/replay");
    const card = screen.getByRole("region", { name: "Your result" });
    expect(
      found.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  // The API serves the live file until the finished one is published.
  it("is there while only the live file is up", async () => {
    open("/my-contests/900000001", file({ live: true, ends_final: false }));

    expect(
      await screen.findByRole("link", { name: "Replay" }),
    ).toBeInTheDocument();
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
    ["the file cannot be read", file({ schema_version: 2 })],
    ["the file has no VIPs", file({ vips: [] })],
  ])("is absent when %s", async (_, reply) => {
    const asked = open("/my-contests/900000001", reply);

    await screen.findByRole("region", { name: "Your result" });
    await settled(opened);

    expect(asked()).toHaveLength(1);
    expect(link()).not.toBeInTheDocument();
  });

  it("asks for nothing on the list", async () => {
    const asked = open("/my-contests", file());

    await screen.findByRole("link", { name: /Mine/ });
    await settled(opened);

    expect(asked()).toEqual([]);
  });
});
