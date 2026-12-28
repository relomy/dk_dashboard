import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { useLocation, useNavigate } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { renderApp, stubApi } from "./appShellTestKit";
import { stubPhone } from "./liveHarness";
import { phoneSnapshot, SNAPSHOT_AT } from "./phoneSportsTestKit";

// Leaving the phone's sport sheet, the phone's back button included.

/** The phone's back button, and the address it leaves you at. */
function Phone() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return (
    <>
      <button
        type="button"
        data-testid="back"
        onClick={() => void navigate(-1)}
      >
        back
      </button>
      <output data-testid="address">{pathname + search}</output>
    </>
  );
}

const switcher = () =>
  within(screen.getByRole("banner")).getByRole("button", {
    name: /NFL|NBA/,
  });
const sheet = () => screen.queryByRole("dialog", { name: "Choose a sport" });
const address = () => screen.getByTestId("address").textContent;
const back = () => fireEvent.click(screen.getByTestId("back"));
const closed = () => waitFor(() => expect(sheet()).not.toBeInTheDocument());

/** On NBA, having come from the NFL Showdown, so a step too many back shows. */
async function openOnSecondPage() {
  stubPhone();
  stubApi("friend", phoneSnapshot());
  renderApp("/live/nflshowdown", undefined, <Phone />);
  vi.spyOn(Date, "now").mockReturnValue(Date.parse(SNAPSHOT_AT) + 60_000);
  await within(await screen.findByRole("banner")).findByRole("button", {
    name: /JAX at DAL/,
  });
  choose(/^NBA/);
  await closed();
  expect(address()).toBe("/live/nba");
}

function choose(name: RegExp) {
  fireEvent.click(switcher());
  fireEvent.click(within(sheet()!).getByRole("link", { name }));
}

async function expectOneStepBackToShowdown() {
  await closed();
  expect(address()).toBe("/live/nba");
  back();
  await waitFor(() => expect(address()).toBe("/live/nflshowdown"));
}

describe("phone sport sheet and history", () => {
  it("closes on back and stays on the page", async () => {
    await openOnSecondPage();
    fireEvent.click(switcher());

    back();
    await expectOneStepBackToShowdown();
  });

  it.each([
    [
      "Escape",
      () => fireEvent.keyDown(document.activeElement!, { key: "Escape" }),
    ],
    [
      "the Close button",
      () =>
        fireEvent.click(
          within(sheet()!).getByRole("button", { name: "Close" }),
        ),
    ],
    [
      "a tap outside",
      () => {
        const outside = document.querySelector('[data-slot="sheet-overlay"]')!;
        fireEvent.pointerDown(outside);
        fireEvent.click(outside);
      },
    ],
    [
      "choosing the sport on screen",
      () =>
        fireEvent.click(within(sheet()!).getByRole("link", { name: /^NBA/ })),
    ],
  ])("leaves no extra history step after %s", async (_, close) => {
    await openOnSecondPage();
    fireEvent.click(switcher());
    // The sheet listens for outside taps from the next tick.
    await new Promise((resolve) => setTimeout(resolve, 0));

    close();
    await expectOneStepBackToShowdown();
  });

  it("replaces the sheet's step with the sport chosen from it", async () => {
    await openOnSecondPage();
    choose(/^NFL Finished|^NFLFinished/);
    await closed();
    expect(address()).toBe("/live/nfl");

    back();
    await waitFor(() => expect(address()).toBe("/live/nba"));
    expect(sheet()).not.toBeInTheDocument();
  });

  it("goes back from Contests to the page it was opened from, not to an open sheet", async () => {
    await openOnSecondPage();
    fireEvent.click(switcher());
    fireEvent.click(within(sheet()!).getByRole("link", { name: "Contests" }));
    await closed();
    expect(address()).toBe("/contests");

    back();
    await waitFor(() => expect(address()).toBe("/live/nba"));
    expect(sheet()).not.toBeInTheDocument();
  });
});
