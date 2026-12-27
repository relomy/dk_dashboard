import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  contestOf,
  load,
  location,
  rail,
  renderLive,
  stubPhone,
  vipOf,
} from "./liveHarness";
import { EMPIRE, FEED_ORDER, VIPS, chips, vipView } from "./liveVipTestKit";

describe("rail", () => {
  it("lists each VIP with rank, PMR and signed distance to cash", async () => {
    await renderLive(load(), "/live/nfl");

    const empire = within(rail()).getByRole("link", { name: /EmpireMaker2/ });
    expect(empire).toHaveTextContent("#511");
    expect(empire).toHaveTextContent("360.0 PMR");
    expect(empire).toHaveTextContent("−0.3");

    const cubbies = within(rail()).getByRole("link", { name: /Cubbiesftw23/ });
    expect(cubbies).toHaveTextContent("#1014");
    expect(cubbies).toHaveTextContent("390.0 PMR");
    expect(cubbies).toHaveTextContent("−9.9");
  });

  it("lists every VIP in the feed, including the ones below the standings cut", async () => {
    await renderLive(load(), "/live/nfl");

    const names = within(rail())
      .getAllByRole("link")
      .map((link) => link.textContent ?? "")
      .filter((text) => FEED_ORDER.some((name) => text.includes(name)));
    expect(names).toHaveLength(FEED_ORDER.length);
    for (const name of FEED_ORDER)
      expect(
        within(rail()).getByRole("link", { name: new RegExp(name) }),
      ).toHaveTextContent(/#\d+/);
  });

  it("opens a VIP from its rail row and keeps them in the URL", async () => {
    const snapshot = load();
    await renderLive(snapshot, "/live/nfl");

    fireEvent.click(within(rail()).getByRole("link", { name: /Cubbiesftw23/ }));

    expect(location()).toBe(
      `${VIPS}&vip=${String(vipOf(snapshot, "Cubbiesftw23").entry_key)}`,
    );
    expect(
      screen.getByRole("heading", { name: "Cubbiesftw23" }),
    ).toBeInTheDocument();
    expect(
      within(rail()).getByRole("link", { name: /Cubbiesftw23/ }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      within(rail()).getByRole("link", { name: /EmpireMaker2/ }),
    ).not.toHaveAttribute("aria-current");
  });

  it("still offers the VIPs view when the contest has no VIPs", async () => {
    // Every captured contest tracks VIPs, so this empties one.
    const snapshot = load();
    contestOf(snapshot).vip_lineups = [];
    await renderLive(snapshot, "/live/nfl");

    fireEvent.click(within(rail()).getByRole("link", { name: /^vips/i }));

    expect(location()).toBe(VIPS);
    expect(
      screen.getByText(/no vips are tracked in this contest/i),
    ).toBeInTheDocument();
  });
});

describe("VIP view focus", () => {
  it("focuses the first VIP when the URL names none", async () => {
    await renderLive(load(), VIPS);

    expect(
      screen.getByRole("heading", { name: FEED_ORDER[0] }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: EMPIRE }),
    ).not.toBeInTheDocument();
  });

  it("focuses the VIP named in the URL, as for a shared link or a reload", async () => {
    const snapshot = load();
    await renderLive(snapshot, vipView(snapshot, EMPIRE));

    expect(screen.getByRole("heading", { name: EMPIRE })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: FEED_ORDER[0] }),
    ).not.toBeInTheDocument();
  });

  it("falls back to the first VIP for an unknown key", async () => {
    await renderLive(load(), `${VIPS}&vip=nobody`);

    expect(
      screen.getByRole("heading", { name: FEED_ORDER[0] }),
    ).toBeInTheDocument();
  });

  it("says so when the contest has no VIPs", async () => {
    const snapshot = load();
    contestOf(snapshot).vip_lineups = [];
    await renderLive(snapshot, VIPS);

    expect(
      screen.getByText(/no vips are tracked in this contest/i),
    ).toBeInTheDocument();
  });
});

describe("cash-line meter", () => {
  it("marks the cash line and places every VIP on the field", async () => {
    await renderLive(load(), VIPS);

    const meter = screen.getByRole("img", { name: /cash line/i });
    expect(meter).toHaveAccessibleName(/cash line at rank 500 of 1136/i);
    expect(meter).toHaveAccessibleName(/EmpireMaker2 #511/);
    expect(meter).toHaveAccessibleName(/Cubbiesftw23 #1014/);
    for (const name of FEED_ORDER)
      expect(meter).toHaveAccessibleName(new RegExp(`${name} #\\d+`));
    expect(screen.getByText("cash 500")).toBeInTheDocument();
  });

  it("says the meter is unavailable when the feed has no cash line rank", async () => {
    const snapshot = load();
    delete contestOf(snapshot).live_metrics.cash_line.rank_cutoff;
    await renderLive(snapshot, VIPS);

    expect(
      screen.queryByRole("img", { name: /cash line/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/cash-line meter unavailable/i),
    ).toBeInTheDocument();
  });
});

describe("on a phone", () => {
  it("replaces the rail with a chip row that switches VIPs", async () => {
    stubPhone();
    const snapshot = load();
    await renderLive(snapshot, VIPS);

    expect(
      screen.queryByRole("navigation", { name: /live views/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: FEED_ORDER[0] }),
    ).toBeInTheDocument();
    expect(
      within(chips()).getByRole("link", { name: new RegExp(FEED_ORDER[0]) }),
    ).toHaveAttribute("aria-current", "page");

    fireEvent.click(
      within(chips()).getByRole("link", { name: /EmpireMaker2/ }),
    );

    expect(location()).toBe(vipView(snapshot, EMPIRE));
    expect(screen.getByRole("heading", { name: EMPIRE })).toBeInTheDocument();
    expect(
      within(chips()).getByRole("link", { name: /EmpireMaker2/ }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("shows each tab with the VIP's margin", async () => {
    stubPhone();
    await renderLive(load(), VIPS);

    expect(
      within(chips()).getByRole("link", { name: /EmpireMaker2/ }),
    ).toHaveTextContent("−0.30");
    expect(
      within(chips()).getByRole("link", { name: /Cubbiesftw23/ }),
    ).toHaveTextContent("−9.90");
  });
});

it('never says "in the money" or "pts in/out"', async () => {
  await renderLive(load(), VIPS);

  expect(screen.queryByText(/in the money/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/pts? in\b|pts? out\b/i)).not.toBeInTheDocument();
});
