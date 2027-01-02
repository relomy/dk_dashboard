import { fireEvent, screen, within } from "@testing-library/react";
import { load, setPlayers, setVips } from "./liveHarness";

// The fixture and the queries the phone Players strip tests share.

/** The width `useWidth` assumes in jsdom, which lays nothing out. */
export const WIDTH = 328;

/** The parts of a snapshot these tests change. */
export interface Editable {
  sports: { nfl: { contests: { state: string }[]; games?: object[] } };
}

export const PRE_GAME = "FSU@MIZZ 07:30PM ET";

export type Status = "Final" | "In-Progress" | typeof PRE_GAME;

export interface Options {
  statuses?: Status[];
  vips?: Array<{ name: string; players: string[]; locked?: boolean }>;
  delta?: string;
  /** Ownership and points for Alpha, Bravo, Charlie and Delta, in that order. */
  own?: number[];
  points?: number[];
}

export const VIPS = [
  { name: "sample_a", players: ["Alpha", "Bravo"] },
  { name: "sample_b", players: ["Alpha"] },
];

/** Alpha is on both VIPs, Bravo on one; Charlie and Delta on neither. */
export function slate({
  statuses,
  vips = VIPS,
  delta = "MIZZ",
  own = [90, 70, 40, 20],
  points = [10, 5, 4, 0],
}: Options = {}): Editable {
  const snapshot = load() as Editable;
  setPlayers(
    snapshot,
    ["Alpha", "Bravo", "Charlie", "Delta"].map((name, index) => ({
      name,
      team: name === "Delta" ? delta : "FSU",
      ownership_pct: own[index],
      fantasy_points: points[index],
      game_status: statuses?.[index] ?? "In-Progress",
    })),
  );
  setVips(
    snapshot,
    vips.map(({ name, players, locked }) => ({
      key: name,
      name,
      liveRows: [
        ...players.map((player) => ({
          is_live: true,
          player_name: player,
          slot: "FLEX",
        })),
        ...(locked ? [{ is_locked: true, slot: "FLEX" }] : []),
      ],
    })),
  );
  return snapshot;
}

export const panel = () => screen.getByRole("region", { name: "Ownership" });
/** The button naming one player. */
export const headline = () => within(panel()).getAllByRole("button")[0];
export const slider = () =>
  within(panel()).getByRole("slider", { name: "Players by ownership" });
/** Where the pointer gestures are. */
export const strip = () => screen.getByTestId("player-strip");
export const slices = () => within(panel()).getAllByTestId("strip-slice");
export const marked = () =>
  slices()
    .filter((slice) => slice.dataset.marked)
    .map((slice) => slice.dataset.player);
export const dimmed = () =>
  slices()
    .filter((slice) => slice.dataset.dimmed)
    .map((slice) => slice.dataset.player);
export const groups = () =>
  within(
    within(panel()).getByRole("group", { name: "Filter by VIPs" }),
  ).getAllByRole("button");
export const group = (label: string) => {
  const found = groups().find((button) => button.textContent?.endsWith(label));
  if (!found) throw new Error(`No group ${label}`);
  return found;
};
export const rows = () =>
  within(screen.getByRole("list", { name: "Players" })).getAllByRole(
    "listitem",
  );
export const names = () =>
  rows().map((row) => row.querySelector("[data-row-name]")?.textContent);
/** The list's count, announced politely. */
export const count = () =>
  screen.getByText(/^\d+ players?$/, { selector: "[role=status]" }).textContent;
export const stillToPlay = () =>
  screen.queryByRole("button", { name: /^Still to play/ });

/** Taps the strip a share of the way across. */
export function tap(share: number) {
  const at = { pointerType: "touch", pointerId: 1, clientX: share * WIDTH };
  fireEvent.pointerDown(strip(), at);
  fireEvent.pointerUp(strip(), at);
}

// Ownership is 90, 70, 40 and 20 of 220, so these land on each in turn.
export const ALPHA = 0.1;
export const BRAVO = 0.55;
export const CHARLIE = 0.75;
export const DELTA = 0.97;
