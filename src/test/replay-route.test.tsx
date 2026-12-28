import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { json } from "./myContestsTestKit";
import {
  fullReplay,
  partialReplay,
  renderReplay,
  said,
  search,
  slider,
  stubReplay,
} from "./replayRouteKit";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ready = () => screen.findByRole("slider");
const press = (key: string) => fireEvent.keyDown(slider(), { key });
const after = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("replay states", () => {
  it("asks for the contest's file and shows that it is loading", async () => {
    const fetchMock = stubReplay(() => json(fullReplay()));
    renderReplay();

    expect(await screen.findByText("Loading the replay…")).toBeInTheDocument();
    await ready();
    expect(fetchMock.mock.calls.map((call) => String(call[0]))).toContainEqual(
      expect.stringContaining("/api/replay?contest_id=900000001"),
    );
  });

  it("says when there is no replay", async () => {
    stubReplay(() =>
      json({ error: { code: "replay_not_found", message: "none" } }, 404),
    );
    renderReplay();

    expect(
      await screen.findByText("There is no replay for this contest."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to My contests" }),
    ).toHaveAttribute("href", "/my-contests");
  });

  it("offers to try again after a failure", async () => {
    stubReplay(
      () => json({ error: { code: "boom", message: "boom" } }, 500),
      () => json(fullReplay()),
    );
    renderReplay();

    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    expect(await ready()).toBeInTheDocument();
  });

  it("rests at the end of the slate, on the first VIP", async () => {
    stubReplay(() => json(fullReplay()));
    renderReplay();
    await ready();

    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent(
      "maple_run",
    );
    expect(screen.getByText("Final, cashed")).toBeInTheDocument();
    expect(screen.getByText("Replay the slate")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Lineup" })).toHaveTextContent(
      "final",
    );
    expect(slider()).toHaveAttribute("aria-valuenow", "125");
    expect(screen.queryByTestId("gap")).not.toBeInTheDocument();
  });

  it("says where an unfinished replay stops, hatches the gap and leaves out an unknown entry count", async () => {
    stubReplay(() => json(partialReplay()));
    renderReplay("", "900000003");
    await ready();

    expect(
      screen.getByText(/This replay stops at .* before the contest ended\./),
    ).toBeInTheDocument();
    expect(screen.getByText(/No snapshots between/)).toBeInTheDocument();
    expect(screen.getByTestId("gap")).toBeInTheDocument();
    expect(screen.queryByText(/^Final/)).not.toBeInTheDocument();
    expect(screen.queryByText("of 367")).not.toBeInTheDocument();
    expect(screen.getByText("level with the cash line")).toBeInTheDocument();
  });

  it("keeps a hidden player locked until their game starts", async () => {
    stubReplay(() => json(fullReplay()));
    renderReplay();
    await ready();
    const lineup = () => screen.getByRole("region", { name: "Lineup" });
    expect(within(lineup()).queryByText("Locked")).not.toBeInTheDocument();

    press("Home");

    expect(within(lineup()).getAllByText("Locked").length).toBeGreaterThan(0);
  });
});

describe("replay time", () => {
  it("moves with the keys, speaks the time and margin, and keeps them in the URL", async () => {
    stubReplay(() => json(fullReplay()));
    renderReplay();
    await ready();
    expect(slider()).toHaveAccessibleName(
      "Time, maple_run's margin over the cash line",
    );

    press("ArrowLeft");
    expect(slider()).toHaveAttribute("aria-valuenow", "124");
    press("PageDown");
    expect(slider()).toHaveAttribute("aria-valuenow", "118");
    expect(said()).toMatch(/^\d{1,2}:\d{2} [AP]M, [+−]\d+\.\d{2}$/);
    await vi.waitFor(() => expect(search()).toMatch(/^\?t=2026-12-2/));

    press("End");
    await vi.waitFor(() => expect(search()).toBe(""));
  });

  it("opens at the URL's time and VIP, and keeps the time on switching VIP", async () => {
    stubReplay(() => json(fullReplay()));
    renderReplay("?vip=900000001-2&t=2026-12-20T20-00-00Z");
    await ready();
    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent(
      "koiPond22",
    );
    expect(slider()).toHaveAttribute("aria-valuenow", "24");

    fireEvent.click(screen.getByRole("link", { name: /brassline/ }));

    expect(slider()).toHaveAccessibleName(
      "Time, brassline's margin over the cash line",
    );
    expect(slider()).toHaveAttribute("aria-valuenow", "24");
    expect(search()).toBe("?vip=900000001-3&t=2026-12-20T20-00-00Z");
  });

  it("goes to a tapped turning point and marks it", async () => {
    stubReplay(() => json(fullReplay()));
    renderReplay();
    await ready();
    const list = screen.getByRole("region", { name: "Turning points" });
    const [first] = within(list).getAllByRole("button");

    fireEvent.click(first!);

    expect(first).toHaveAttribute("aria-current", "true");
    expect(slider()).toHaveAttribute("aria-valuenow", "5");
  });
});

describe("playback", () => {
  async function open(motion: boolean) {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: motion && query.includes("no-preference"),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    stubReplay(() => json(fullReplay()));
    renderReplay();
    await ready();
    vi.useFakeTimers();
  }
  const now = () => Number(slider().getAttribute("aria-valuenow"));
  const play = () =>
    fireEvent.click(screen.getByRole("button", { name: "Play" }));

  it("starts only when asked", async () => {
    await open(true);
    await after(5_000);
    expect(now()).toBe(125);
  });

  it("sweeps step by step, holding on a turning point", async () => {
    await open(true);
    play();
    expect(now()).toBe(0);
    await after(100);
    expect(now()).toBe(1);

    // The first turning point is step 5.
    // One timer per step, each set after the last has rendered.
    await after(100);
    await after(100);
    await after(100);
    await after(100);
    expect(now()).toBe(5);
    await after(900);
    expect(now()).toBe(5);
    await after(200);
    expect(now()).toBe(6);
  });

  it("jumps from turning point to turning point when motion is reduced", async () => {
    await open(false);
    play();
    await after(1_000);
    expect(now()).toBe(5);
    await after(1_000);
    expect(now()).toBe(9);
  });

  it("stops when a turning point is chosen", async () => {
    await open(true);
    play();
    const list = screen.getByRole("region", { name: "Turning points" });
    fireEvent.click(within(list).getAllByRole("button")[2]!);

    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
    await after(3_000);
    expect(now()).toBe(14);
  });
});

describe("what a replay cannot show", () => {
  const startedBefore = (minutes: number) => {
    const file = fullReplay();
    const first = Date.parse(file.steps[0]!.at);
    file.start_time = new Date(first - minutes * 60_000).toISOString();
    return file;
  };
  const late = () => screen.queryByText(/after the contest began/);
  const cashingFor = () => screen.getByText("Cashing for").parentElement;

  it("says when the file starts over 12 minutes after the contest", async () => {
    stubReplay(() => json(startedBefore(26)));
    renderReplay();
    await ready();

    expect(late()).toHaveTextContent(
      /^This replay starts at \d{1,2}:\d{2} [AP]M, after the contest began\.$/,
    );
    expect(cashingFor()).toHaveTextContent("of the replay");
    expect(cashingFor()).not.toHaveTextContent("of the slate");
  });

  it("says nothing when the file starts within 12 minutes", async () => {
    stubReplay(() => json(startedBefore(12)));
    renderReplay();
    await ready();

    expect(late()).not.toBeInTheDocument();
    expect(cashingFor()).toHaveTextContent("of the slate");
  });

  it("claims only what is known when there are no turning points", async () => {
    const file = fullReplay();
    file.vips[0]!.turning_points = [];
    stubReplay(() => json(file));
    renderReplay();
    await ready();

    expect(
      screen.getByRole("region", { name: "Turning points" }),
    ).toHaveTextContent("None: no crossing that held and no sudden swing");
  });

  it.each([
    ["", "Back to My contests", "/my-contests"],
    ["?from=live", "Back to Live", "/"],
  ])("leads back from a replay with no VIPs%s", async (query, name, href) => {
    stubReplay(() => json({ ...fullReplay(), vips: [] }));
    renderReplay(query);

    expect(
      await screen.findByText("No VIPs are tracked in this contest."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
  });

  it("sets the weekday above the time when the replay runs over days", async () => {
    const file = fullReplay();
    file.steps.at(-1)!.at = "2026-12-23T18:00:00Z";
    stubReplay(() => json(file));
    renderReplay();
    await ready();
    const [first] = within(
      screen.getByRole("region", { name: "Turning points" }),
    ).getAllByRole("button");
    const time = first!.querySelector("time")!;

    expect(time).toHaveTextContent(/^Sun \d{1,2}:\d{2} [AP]M$/);
    expect(time.querySelector("span")).toHaveTextContent(/^Sun$/);
    expect(time.querySelector("span")).toHaveClass("block");
  });
});
