import { QueryClient } from "@tanstack/react-query";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { resetLoadAnimation } from "../hooks/useLoadAnimation";
import { picture, results, search } from "./finishRouteKit";
import { contest, json, renderAt, stubApi } from "./myContestsTestKit";
import { fullReplay } from "./replayRouteKit";

beforeEach(() => {
  resetLoadAnimation();
  stubApi({ results });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** `stubApi`, with `/api/replay` answering `reply`. */
function stubReplay(reply: () => Promise<Response>) {
  const others = globalThis.fetch;
  vi.stubGlobal("fetch", (input: RequestInfo | URL) =>
    String(input).includes("/api/replay?") ? reply() : others(input),
  );
}

const noReplay = () => json({ error: { code: "boom", message: "boom" } }, 500);
const replayLink = () =>
  screen.queryByRole("link", { name: /^Replay the slate/ });

it("draws without a slow replay after a second, and adds it when it arrives", async () => {
  let arrive: (response: Response) => void = () => {};
  stubReplay(() => new Promise((resolve) => (arrive = resolve)));
  renderAt("/my-contests/c1");

  await screen.findByRole("region", { name: "Your result" }, { timeout: 2500 });
  expect(replayLink()).toBeNull();
  fireEvent.change(search(), { target: { value: "r3" } });

  arrive(json(fullReplay()));
  expect(
    await screen.findByRole("link", { name: /^Replay the slate/ }),
  ).toBeInTheDocument();
  expect(search()).toHaveValue("r3");
});

/** The VIP avatars on the page, by the initials on them. */
const vipMarks = () =>
  [...document.querySelectorAll(".text-vip-foreground")].map(
    (mark) => mark.textContent,
  );

it("marks the replay's VIPs in the picture and the table, and nobody without one", async () => {
  const withVip = {
    schema_version: 1,
    contests: [
      contest(
        "c10",
        "NFL",
        "With a VIP",
        "2026-12-20T17:00:00Z",
        [
          { name: "maple_run", rank: 1, points: 200, payout_cents: 100 },
          { name: "friend", rank: 2, points: 190, payout_cents: 0 },
        ],
        1,
      ),
    ],
  };
  stubApi({ results: withVip });
  renderAt("/my-contests/c10");
  await picture();
  expect(vipMarks()).toEqual([]);
  cleanup();

  stubApi({ results: withVip });
  stubReplay(() => Promise.resolve(json(fullReplay())));
  renderAt("/my-contests/c10");
  await picture();
  // One in the picture and one in the table.
  expect(vipMarks()).toEqual(["MA", "MA"]);
});

it("draws without a replay that fails, and stays drawn while it is asked for again", async () => {
  let calls = 0;
  stubReplay(() => {
    calls += 1;
    return calls === 1
      ? Promise.resolve(noReplay())
      : new Promise<Response>(() => {});
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  renderAt("/my-contests/c1", client);
  await screen.findByRole("region", { name: "Your result" });
  fireEvent.change(search(), { target: { value: "r3" } });

  // What a refetch on window focus does to a query that has only failed.
  await act(async () => {
    void client.refetchQueries({ queryKey: ["replay"] });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  expect(calls).toBe(2);
  expect(screen.queryByText("Loading…")).toBeNull();
  expect(search()).toHaveValue("r3");
});
