import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VipView } from "../components/live/VipView";
import { ShiftsContext } from "../context/ShiftsContext";
import {
  INSIDE,
  nflModel,
  OUTSIDE,
  takenAt,
} from "../lib/__tests__/shiftsTestKit";
import type { ShiftsFeed } from "../lib/shifts";
import { NAME, recordedFeed } from "./shiftsRouteTestKit";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderVip(feed: ShiftsFeed, name = NAME.empire) {
  const model = nflModel({ EmpireMaker2: INSIDE });
  const vip = model.vips.find((candidate) => candidate.name === name)!;
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <ShiftsContext.Provider value={feed}>
          <VipView
            model={model}
            vip={vip}
            tabbed={false}
            trainHref={() => ""}
            vipHref={() => ""}
          />
        </ShiftsContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  return screen.getByRole("region", { name: "Position" });
}

const crossed = () =>
  recordedFeed(nflModel(), nflModel({ EmpireMaker2: INSIDE }));

describe("the VIP panel's crossing sentence", () => {
  it("says which way, since when, and what the VIP and the line did", () => {
    expect(renderVip(crossed())).toHaveTextContent(
      /Moved into cashing since \d{1,2}:\d{2}( [AP]M)?\. (Scored|Lost)/,
    );
  });

  it("says both directions for a VIP who crossed twice", () => {
    const feed = crossed();
    const panel = renderVip(feed);
    act(() =>
      feed.record(
        nflModel({ EmpireMaker2: OUTSIDE }, takenAt("2026-10-04T18:46:34Z")),
        { visit: false },
      ),
    );
    expect(panel).toHaveTextContent("Moved in, then back out since");
  });

  it("is absent for a VIP without an unread crossing", () => {
    expect(renderVip(crossed(), NAME.tuck)).not.toHaveTextContent(/since/);
  });

  it("goes once the crossing is read", () => {
    const feed = crossed();
    const panel = renderVip(feed);
    act(() => feed.openSummary("nfl"));
    expect(panel).not.toHaveTextContent(/since/);
  });

  it("marks the crossing as shown, but not while the tab is hidden", () => {
    const seen = crossed();
    const shown = vi.spyOn(seen, "markShown");
    renderVip(seen);
    expect(shown).toHaveBeenLastCalledWith([seen.feed()[0].id]);

    cleanup();
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    const unseen = crossed();
    const hidden = vi.spyOn(unseen, "markShown");
    renderVip(unseen);
    expect(hidden).not.toHaveBeenCalled();
  });
});
