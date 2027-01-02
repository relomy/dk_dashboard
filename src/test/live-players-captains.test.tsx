import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import mock from "../../public/mock/snapshots/live-mock-showdown-vip-captains.json";
import { golf, PATH } from "./liveGolfTestKit";
import {
  load,
  openPhoneRow,
  playerRow,
  renderLive,
  setPlayers,
  setVips,
  stubPhone,
} from "./liveHarness";

// Which VIPs captained a player, on the Players page. The captured snapshot the harness loads is a
// classic contest, so the cases are hand-built; the last one reads the README's Showdown mock.

type Golf = { sports: { golf: { contests: { name: string }[] } } };

const NAMES = ["Ann", "Bob", "Cat", "Dan", "Eve"];

/** A VIP per slot, each with Alpha in it; null is a VIP without Alpha. */
function showdown(...slots: (string | null)[]): object {
  const snapshot = load() as object;
  setPlayers(snapshot, [{ name: "Alpha" }, { name: "Bravo" }]);
  setVips(
    snapshot,
    slots.map((slot, at) => ({
      key: NAMES[at],
      name: NAMES[at],
      liveRows: slot === null ? [] : [{ slot, player_name: "Alpha" }],
    })),
  );
  return snapshot;
}

/** A closed phone row's circles: what is read out, what the outline holds and what follows it. */
function phoneRow(player: string): HTMLElement {
  return screen
    .getByText(player, { selector: "[data-row-name]" })
    .closest("li")!;
}

function riders(player = "Alpha") {
  const row = phoneRow(player).querySelector("button")!;
  const outline = row.querySelector("[data-captains]");
  return {
    spoken:
      row.querySelector("[role=img][aria-label^=On]")?.ariaLabel ??
      outline?.previousElementSibling?.textContent,
    outline: outline?.textContent ?? null,
    after: outline?.nextElementSibling?.matches("[aria-hidden]")
      ? outline.nextElementSibling.textContent
      : null,
  };
}

const openedLinks = () =>
  within(phoneRow("Alpha"))
    .getAllByRole("link")
    .map((link) => link.textContent);

describe("phone Players captains", () => {
  it("outlines every VIP when all of them captained the player", async () => {
    stubPhone();
    await renderLive(showdown("CPT", "CPT"));

    expect(riders()).toEqual({
      spoken: "Captain for Ann and Bob.",
      outline: "CPTANBO",
      after: null,
    });
  });

  it("puts the captains first and the rest after the outline", async () => {
    stubPhone();
    await renderLive(showdown("FLEX", "CPT", "FLEX", "CPT"));

    expect(riders()).toEqual({
      spoken: "Captain for Bob and Dan. Also on Ann and Cat.",
      outline: "CPTBODA",
      after: "ANCA",
    });
    openPhoneRow("Alpha");
    expect(openedLinks()).toEqual(["BOBobCPT", "DADanCPT", "ANAnn", "CACat"]);
  });

  it("draws no outline when nobody captained the player", async () => {
    stubPhone();
    await renderLive(showdown("FLEX", "FLEX"));

    expect(riders()).toEqual({
      spoken: "On Ann, Bob",
      outline: null,
      after: null,
    });
  });

  it("outlines each player's own captains", async () => {
    stubPhone();
    const snapshot = showdown("FLEX", "FLEX");
    setVips(snapshot, [
      {
        key: "Ann",
        name: "Ann",
        liveRows: [
          { slot: "CPT", player_name: "Alpha" },
          { slot: "FLEX", player_name: "Bravo" },
        ],
      },
      {
        key: "Bob",
        name: "Bob",
        liveRows: [
          { slot: "FLEX", player_name: "Alpha" },
          { slot: "CPT", player_name: "Bravo" },
        ],
      },
    ]);
    await renderLive(snapshot);

    expect(riders("Alpha")).toMatchObject({ outline: "CPTAN", after: "BO" });
    expect(riders("Bravo")).toMatchObject({ outline: "CPTBO", after: "AN" });
  });

  it.each([
    [["FLEX", "FLEX", "FLEX", "FLEX", "CPT"], "CPTEV", "ANBO+2"],
    [["CPT", "CPT", "CPT", "CPT", "CPT"], "CPTANBOCA", "+2"],
  ])(
    "gives captains the places first among more than 4 VIPs (%j)",
    async (slots, outline, after) => {
      stubPhone();
      await renderLive(showdown(...slots));

      expect(riders()).toMatchObject({ outline, after });
    },
  );

  it("does not mark a captain still hidden in a VIP's lineup", async () => {
    stubPhone();
    const snapshot = showdown("FLEX", "FLEX");
    setVips(snapshot, [
      {
        key: "Ann",
        name: "Ann",
        liveRows: [{ slot: "CPT", player_name: "Alpha", is_locked: true }],
      },
      {
        key: "Bob",
        name: "Bob",
        liveRows: [{ slot: "FLEX", player_name: "Alpha" }],
      },
    ]);
    await renderLive(snapshot);

    expect(riders()).toMatchObject({ spoken: "On Bob", outline: null });
  });

  it("draws no outline in a golf Showdown, which has no Captain", async () => {
    stubPhone();
    const snapshot = golf() as Golf;
    const name = "Scottie Scheffler";
    setVips(
      snapshot,
      [
        {
          key: "Ann",
          name: "Ann",
          liveRows: [{ slot: "G", player_name: name }],
        },
      ],
      "golf",
    );
    snapshot.sports.golf.contests[0].name = "PGA Showdown";
    await renderLive(snapshot, PATH);

    expect(riders(name)).toEqual({
      spoken: "On Ann",
      outline: null,
      after: null,
    });
  });
});

describe("desktop Players captains", () => {
  const column = async (...slots: string[]) => {
    await renderLive(showdown(...slots));
    const cell = within(playerRow("Alpha")).getAllByRole("cell").at(-1)!;
    const labels = (element: Element) =>
      Array.from(element.querySelectorAll("a"), (link) => {
        expect(link).toHaveAttribute("title", link.getAttribute("aria-label"));
        return link.getAttribute("aria-label");
      });
    const outline = cell.querySelector<HTMLElement>("[data-captains]");
    return {
      all: labels(cell),
      outline: outline ? labels(outline) : null,
      more: within(cell)
        .queryAllByRole("img")
        .map((more) => more.getAttribute("aria-label")),
    };
  };

  it("outlines the captains ahead of the other links", async () => {
    expect(await column("FLEX", "CPT")).toEqual({
      all: ["Bob, captain", "Ann"],
      outline: ["Bob, captain"],
      more: [],
    });
  });

  it("draws no outline when nobody captained the player", async () => {
    expect(await column("FLEX", "FLEX")).toEqual({
      all: ["Ann", "Bob"],
      outline: null,
      more: [],
    });
  });

  it("names a captain it counts instead of drawing", async () => {
    const { outline, more } = await column("CPT", "CPT", "CPT", "FLEX");

    expect(outline).toEqual(["Ann, captain", "Bob, captain", "Cat, captain"]);
    // The narrow table hides the third captain and the fourth VIP.
    expect(more).toEqual(["Captain for Cat. Also on Dan."]);
  });
});

describe("mock snapshot with VIP captains", () => {
  it("outlines two captains and counts the VIPs without room", async () => {
    stubPhone();
    await renderLive(structuredClone(mock) as object, "/live/nbashowdown");

    expect(riders("Victor Wembanyama")).toEqual({
      spoken:
        "Captain for tundra_owl and copper_finch. Also on maple_rook, quartz_hare and indigo_lynx.",
      outline: "CPTTUCO",
      after: "MA+2",
    });
  });
});
