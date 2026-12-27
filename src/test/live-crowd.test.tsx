import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import full from "../../public/mock/snapshots/live-mock-crowd.json";
import top from "../../public/mock/snapshots/live-mock-crowd-top500.json";
import {
  contestOf,
  location,
  renderLive,
  stubPhone,
  type Json,
} from "./liveHarness";
import { position } from "./livePanelTestKit";

/* oxlint-disable typescript/no-unsafe-assignment, typescript/no-unsafe-member-access, typescript/no-unsafe-call -- Fixtures are reshaped as raw JSON. */

const VIPS = "/live/nfl?view=vips";
const copy = (fixture: unknown): Json => structuredClone(fixture);

const crowd = () => within(position()).getByRole("img");
const field = () => screen.getByTestId("crowd-field");
const pins = () => screen.getAllByTestId("crowd-pin");
/** A pin's centre, from where it was moved to. */
const pinX = (pin: HTMLElement) =>
  Number(/translateX\(([\d.]+)px\)/.exec(pin.style.transform)?.[1]);

function press(x: number, y: number, to = x) {
  const at = { pointerType: "touch", pointerId: 1 };
  fireEvent.pointerDown(field(), { ...at, clientX: x, clientY: y });
  fireEvent.pointerMove(field(), { ...at, clientX: to, clientY: y });
}
const release = (x: number, y: number) =>
  fireEvent.pointerUp(field(), {
    pointerType: "touch",
    pointerId: 1,
    clientX: x,
    clientY: y,
  });

describe("the crowd on the Live route", () => {
  it("describes the crowd, the line and where the VIP stands", async () => {
    stubPhone();
    await renderLive(copy(full), VIPS);

    expect(crowd()).toHaveAccessibleName(
      "100 entries at or above the cash line at 128.02 points, 400 below. maple_run: 141.30 points, +13.28 to the line, rank #23, 24 entries on that score.",
    );
    expect(position()).toHaveTextContent("400 belowcash 128.02100 above");
    expect(pins()).toHaveLength(3);
    expect(field()).toHaveClass("touch-pan-y");
  });

  it("reads the rank under a drag and returns to the counts on release", async () => {
    stubPhone();
    await renderLive(copy(full), VIPS);

    press(10, 120, 320);

    expect(position()).toHaveTextContent(
      /\d+\.\d\d would be #\d+\d+ within a point/,
    );
    expect(position()).not.toHaveTextContent("400 below");
    expect(position().querySelector("[aria-live]")).toBeNull();
    release(320, 120);
    expect(position()).toHaveTextContent("400 below");
  });

  it("selects the VIP whose pin is tapped, within 18px of its centre", async () => {
    stubPhone();
    await renderLive(copy(full), VIPS);
    const x = Math.min(...pins().map(pinX));

    press(x - 17, 14);
    release(x - 17, 14);

    expect(location()).toContain("vip=");
    expect(screen.getByRole("heading", { level: 2 })).not.toHaveTextContent(
      "maple_run",
    );
  });

  it("does not select on a drag, or on a tap outside the pin band", async () => {
    stubPhone();
    await renderLive(copy(full), VIPS);
    const x = Math.min(...pins().map(pinX));

    press(x, 14, x + 40);
    release(x + 40, 14);
    press(x, 90);
    release(x, 90);

    expect(location()).toBe(VIPS);
  });

  it("says what a partial crowd leaves out and ranks across the band", async () => {
    stubPhone();
    await renderLive(copy(top), VIPS);

    expect(position()).toHaveTextContent(
      "Dots show the top 500. The feed leaves out the other 4,400, except your VIPs.",
    );
    expect(position()).toHaveTextContent("3,800 belowcash 128.021,100 above");

    press(150, 120, 4);

    expect(position()).toHaveTextContent(/would be #[\d,]+ or lower/);
  });

  it("shows low and high without a cash line", async () => {
    const snapshot = copy(full);
    contestOf(snapshot).live_metrics = {};
    delete contestOf(snapshot).metrics.distance_to_cash;
    await renderLive(snapshot, VIPS);

    expect(position()).toHaveTextContent(/low \d+\.\d\dhigh \d+\.\d\d/);
    expect(crowd()).toHaveAccessibleName(/no cash line/);
  });

  it.each([
    {
      known: "a count",
      words: "367 entries, all level",
      edit: (contest: Json) => {
        contest.standings = contest.standings.slice(0, 367);
      },
    },
    {
      known: "only the maximum",
      words: "Up to 4,900 entries, all level",
      edit: (contest: Json) => {
        contest.max_entries = 4900;
      },
    },
    {
      known: "neither",
      words: "Entries not in the feed",
      edit: (contest: Json) => {
        delete contest.max_entries;
        delete contest.standings;
      },
    },
  ])(
    "stands the crowd level before the start, knowing $known",
    async ({ words, edit }) => {
      const snapshot = copy(full);
      contestOf(snapshot).state = "upcoming";
      edit(contestOf(snapshot));
      await renderLive(snapshot, VIPS);

      expect(position()).toHaveTextContent(words);
      expect(crowd()).toHaveAccessibleName(`${words}.`);
      expect(pins()).toHaveLength(3);
      press(10, 100, 200);
      expect(position()).not.toHaveTextContent("would be");
    },
  );

  it("gives a VIP with no score no pin but keeps the others' crowd", async () => {
    const snapshot = copy(full);
    const contest = contestOf(snapshot);
    const [first] = contest.vip_lineups;
    contest.standings = contest.standings.filter(
      (row: Json) => row.entry_key !== first.entry_key,
    );
    delete first.points;
    delete contest.metrics.distance_to_cash;
    await renderLive(snapshot, VIPS);

    expect(position()).toHaveTextContent("No score");
    expect(pins()).toHaveLength(2);
    expect(crowd()).not.toHaveAccessibleName(/maple_run/);
  });

  it("says the crowd is unavailable without standings", async () => {
    const snapshot = copy(full);
    delete contestOf(snapshot).standings;
    await renderLive(snapshot, VIPS);

    expect(position()).toHaveTextContent(
      "Crowd unavailable: the feed has no standings.",
    );
  });

  it("lights the Train's pile and takes a tapped pin to that VIP", async () => {
    stubPhone();
    await renderLive(copy(full), "/live/nfl?view=trains");

    expect(crowd()).toHaveAccessibleName(
      /The ×\d+ train: \d+\.\d\d points, .*entries on that score/,
    );
    const x = Math.min(...pins().map(pinX));
    press(x, 14);
    release(x, 14);

    expect(location()).toContain("view=vips&vip=");
  });
});
